import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Actor, canTransition, computeTotals, orderStatusLabel } from '@angogift/shared';
import { FulfilmentType, OrderStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { AuditService, NotificationService } from '../common/audit.service';
import { deliveryCode, orderNumber } from '../common/util';
import { CheckoutDto } from './orders.dto';
import { PaymentGateway } from '../payments/payment-gateway.service';

type Tx = Prisma.TransactionClient;

export interface ActorRef {
  type: Actor;
  userId?: string;
}

const RELEASES_STOCK: OrderStatus[] = ['CANCELLED', 'REJECTED'];

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private notifications: NotificationService,
    private gateway: PaymentGateway,
    private config: ConfigService,
  ) {}

  private get defaultCommissionBps() {
    return Number(this.config.get('PLATFORM_COMMISSION_BPS') ?? 1000);
  }

  /** Prices an order without creating it. Used by the checkout screen. */
  async quote(dto: CheckoutDto) {
    const priced = await this.price(this.prisma, dto, false);
    return { ...priced.totals, lines: priced.lines.map(({ variantId, ...l }) => l), deliveryEtaMins: priced.etaMins };
  }

  /** strict=false for quotes: the customer may not have typed the address yet. */
  private async price(tx: Tx, dto: CheckoutDto, strict = true) {
    const store = await tx.store.findFirst({ where: { id: dto.storeId, status: 'APPROVED' } });
    if (!store) throw new NotFoundException('Loja indisponível');

    const offered: Record<FulfilmentType, boolean> = {
      PICKUP: store.offersPickup,
      STORE_DELIVERY: store.offersStoreDelivery,
      PLATFORM_DELIVERY: store.offersPlatformDelivery,
    };
    if (!offered[dto.fulfilment]) throw new BadRequestException('Esta loja não oferece esse tipo de entrega');
    if (dto.fulfilment !== 'PICKUP' && (!dto.deliveryMunicipality || (strict && !dto.deliveryAddress))) {
      throw new BadRequestException('Indique a morada de entrega');
    }
    if (strict && dto.isGift && dto.fulfilment !== 'PICKUP' && (!dto.recipientName || !dto.recipientPhone)) {
      throw new BadRequestException('Indique o nome e telefone de quem recebe o presente');
    }

    const productIds = [...new Set(dto.items.map((i) => i.productId))];
    const products = await tx.product.findMany({
      where: { id: { in: productIds }, storeId: store.id, isRemoved: false },
      include: { variants: true },
    });
    let maxPrep = 0;
    const lines = dto.items.map((item) => {
      const p = products.find((x) => x.id === item.productId);
      if (!p || !p.isAvailable) throw new BadRequestException('Um dos produtos já não está disponível');
      const variant = item.variantId
        ? p.variants.find((v) => v.id === item.variantId)
        : p.variants.length === 1 ? p.variants[0] : undefined;
      if (!variant) throw new BadRequestException(`Escolha uma opção para "${p.name}"`);
      if (item.personalization && !p.isPersonalizable) throw new BadRequestException(`"${p.name}" não é personalizável`);
      maxPrep = Math.max(maxPrep, p.prepTimeMins);
      return {
        productId: p.id,
        variantId: variant.id,
        name: p.name,
        variantName: p.variants.length > 1 ? variant.name : null,
        unitPrice: p.price + variant.priceDelta,
        quantity: item.quantity,
        personalization: item.personalization ?? null,
      };
    });
    const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
    if (subtotal < store.minOrderValue) {
      throw new BadRequestException(`Valor mínimo de encomenda: ${store.minOrderValue} Kz`);
    }

    let deliveryFee = 0;
    let etaMins = maxPrep;
    if (dto.fulfilment === 'PLATFORM_DELIVERY') {
      const zone = await tx.deliveryZone.findFirst({
        where: {
          municipality: dto.deliveryMunicipality,
          isActive: true,
          stores: { some: { storeId: store.id } },
        },
      });
      if (!zone) throw new BadRequestException('Ainda não entregamos nesta zona a partir desta loja');
      deliveryFee = zone.fee;
      etaMins += zone.etaMins;
    } else if (dto.fulfilment === 'STORE_DELIVERY') {
      deliveryFee = store.storeDeliveryFee;
    }

    let discount = 0;
    let couponCode: string | null = null;
    if (dto.couponCode) {
      const c = await tx.coupon.findFirst({
        where: {
          code: dto.couponCode.trim().toUpperCase(),
          isActive: true,
          OR: [{ storeId: null }, { storeId: store.id }],
        },
      });
      const valid = c && (!c.expiresAt || c.expiresAt > new Date()) && (c.maxUses == null || c.uses < c.maxUses);
      if (!c || !valid) throw new BadRequestException('Código promocional inválido ou expirado');
      if (subtotal < c.minSubtotal) throw new BadRequestException(`Este código exige um mínimo de ${c.minSubtotal} Kz`);
      discount = c.percentOff ? Math.round((subtotal * c.percentOff) / 100) : (c.amountOff ?? 0);
      couponCode = c.code;
    }

    if (dto.giftWrap && store.giftWrapFee == null) throw new BadRequestException('Esta loja não oferece embrulho');
    const commissionBps = store.commissionBps ?? this.defaultCommissionBps;
    const totals = computeTotals({
      subtotal,
      discount,
      deliveryFee,
      giftWrapFee: dto.giftWrap ? store.giftWrapFee ?? 0 : 0,
      commissionBps,
      storeKeepsDeliveryFee: dto.fulfilment === 'STORE_DELIVERY',
    });
    return { store, lines, totals, commissionBps, couponCode, etaMins };
  }

  /**
   * Creates the order and reserves stock atomically. The Idempotency-Key header
   * makes a retried request (flaky mobile data) return the same order instead
   * of creating a duplicate.
   */
  async checkout(customerId: string, dto: CheckoutDto, idempotencyKey?: string) {
    if (idempotencyKey) {
      const existing = await this.prisma.order.findUnique({ where: { idempotencyKey } });
      if (existing) {
        if (existing.customerId !== customerId) throw new ConflictException('Chave de idempotência em uso');
        return this.detail(existing.id);
      }
    }
    if (dto.scheduledFor && new Date(dto.scheduledFor) < new Date()) {
      throw new BadRequestException('A data agendada já passou');
    }

    const orderId = await this.prisma.$transaction(async (tx) => {
      const { store, lines, totals, commissionBps, couponCode } = await this.price(tx, dto);

      for (const l of lines) {
        // Conditional decrement: fails cleanly instead of overselling under concurrency.
        const res = await tx.productVariant.updateMany({
          where: { id: l.variantId, stock: { gte: l.quantity } },
          data: { stock: { decrement: l.quantity } },
        });
        if (res.count === 0) throw new ConflictException(`Stock insuficiente para "${l.name}"`);
      }
      if (couponCode) await tx.coupon.update({ where: { code: couponCode }, data: { uses: { increment: 1 } } });

      const order = await tx.order.create({
        data: {
          number: orderNumber(),
          customerId,
          storeId: store.id,
          fulfilment: dto.fulfilment,
          deliveryMunicipality: dto.fulfilment === 'PICKUP' ? null : dto.deliveryMunicipality,
          deliveryAddress: dto.fulfilment === 'PICKUP' ? null : dto.deliveryAddress,
          deliveryReference: dto.deliveryReference,
          deliveryLat: dto.fulfilment === 'PICKUP' ? null : dto.deliveryLat ?? null,
          deliveryLng: dto.fulfilment === 'PICKUP' ? null : dto.deliveryLng ?? null,
          recipientName: dto.recipientName,
          recipientPhone: dto.recipientPhone,
          scheduledFor: dto.scheduledFor ? new Date(dto.scheduledFor) : null,
          windowLabel: dto.windowLabel,
          isGift: !!dto.isGift,
          giftMessage: dto.giftMessage,
          hideSender: !!dto.hideSender,
          giftWrap: !!dto.giftWrap,
          notes: dto.notes,
          ...totals,
          commissionBps,
          couponCode,
          deliveryCode: deliveryCode(),
          idempotencyKey,
          items: {
            create: lines.map((l) => ({
              productId: l.productId, variantId: l.variantId, name: l.name, variantName: l.variantName,
              unitPrice: l.unitPrice, quantity: l.quantity, personalization: l.personalization,
            })),
          },
          events: { create: { to: 'AWAITING_PAYMENT', actorType: 'CUSTOMER', actorId: customerId } },
          ...(dto.fulfilment === 'PLATFORM_DELIVERY' && { delivery: { create: { fee: totals.deliveryFee } } }),
        },
      });
      await tx.stockMovement.createMany({
        data: lines.map((l) => ({ variantId: l.variantId, delta: -l.quantity, reason: 'ORDER_RESERVED' as const, orderId: order.id, actorId: customerId })),
      });
      return order.id;
    });
    return this.detail(orderId);
  }

  detail(id: string) {
    return this.prisma.order.findUniqueOrThrow({
      where: { id },
      include: {
        items: true,
        // No store phone: customers reach stores through the in-app chat.
        store: { select: { id: true, name: true, slug: true, address: true, municipality: true } },
        payments: { orderBy: { createdAt: 'desc' }, select: { id: true, method: true, status: true, amount: true, providerReference: true, createdAt: true, confirmedAt: true } },
        events: { orderBy: { createdAt: 'asc' } },
        delivery: { include: { courier: { select: { id: true, name: true, phone: true } } } },
      },
    });
  }

  /** What a customer sees. The delivery code is shown only to the customer, never to the store or courier. */
  async forCustomer(id: string, customerId: string) {
    const o = await this.detail(id).catch(() => null);
    if (!o || o.customerId !== customerId) throw new NotFoundException('Encomenda não encontrada');
    return o;
  }

  listForCustomer(customerId: string) {
    return this.prisma.order.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      include: { store: { select: { name: true } }, items: { select: { name: true, quantity: true } } },
    });
  }

  /**
   * The single place order status changes. Checks the state machine, writes
   * the event + audit log, releases stock, refunds and notifies.
   */
  async transition(
    orderId: string,
    to: OrderStatus,
    actor: ActorRef,
    opts: { note?: string; code?: string; tx?: Tx } = {},
  ) {
    const run = async (tx: Tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId }, include: { payments: true, items: true } });
      if (!order) throw new NotFoundException('Encomenda não encontrada');
      if (!canTransition(order.status, to, actor.type, order.fulfilment)) {
        throw new BadRequestException(`Não é possível passar de "${orderStatusLabel.pt[order.status]}" para "${orderStatusLabel.pt[to]}"`);
      }
      if (to === 'DELIVERED' && actor.type !== 'ADMIN' && order.status !== 'DISPUTED') {
        if (!opts.code || opts.code !== order.deliveryCode) throw new ForbiddenException('Código de entrega incorreto');
      }
      if (to === 'REJECTED' && !opts.note) throw new BadRequestException('Indique o motivo da recusa');

      // Optimistic concurrency: only update if nobody changed the status in between.
      const res = await tx.order.updateMany({
        where: { id: orderId, status: order.status },
        data: { status: to, ...(to === 'REJECTED' && { rejectReason: opts.note }) },
      });
      if (res.count === 0) throw new ConflictException('A encomenda foi alterada entretanto. Atualize e tente novamente.');

      await tx.orderEvent.create({
        data: { orderId, from: order.status, to, actorType: actor.type, actorId: actor.userId, note: opts.note },
      });
      await this.audit.log(actor.userId ?? null, 'order.status', 'Order', orderId, { from: order.status, to, note: opts.note ?? null }, tx);

      if (RELEASES_STOCK.includes(to)) {
        for (const item of order.items) {
          if (!item.variantId) continue;
          await tx.productVariant.update({ where: { id: item.variantId }, data: { stock: { increment: item.quantity } } });
          await tx.stockMovement.create({
            data: { variantId: item.variantId, delta: item.quantity, reason: 'ORDER_RELEASED', orderId, actorId: actor.userId },
          });
        }
        for (const p of order.payments) {
          if (p.status === 'PENDING') {
            await tx.payment.update({ where: { id: p.id }, data: { status: 'CANCELLED' } });
          } else if (p.status === 'CONFIRMED' && p.method !== 'CASH_ON_DELIVERY') {
            // Refund through the provider; settlement records keep the trail.
            await this.gateway.refund(p.method, p.provider, p.providerReference!, p.amount);
            await tx.payment.update({ where: { id: p.id }, data: { status: 'REFUNDED', refundedAmount: p.amount } });
            await this.audit.log(actor.userId ?? null, 'payment.refund', 'Payment', p.id, { amount: p.amount }, tx);
          }
        }
      }

      if (to === 'DELIVERED') {
        await tx.delivery.updateMany({ where: { orderId }, data: { deliveredAt: new Date() } });
        // Cash collected at the door counts as confirmed payment once delivered.
        await tx.payment.updateMany({
          where: { orderId, method: 'CASH_ON_DELIVERY', status: 'PENDING' },
          data: { status: 'CONFIRMED', confirmedAt: new Date() },
        });
        for (const item of order.items) {
          await tx.product.update({ where: { id: item.productId }, data: { popularity: { increment: item.quantity } } });
        }
      }
      if (to === 'PICKED_UP') await tx.delivery.updateMany({ where: { orderId }, data: { pickedUpAt: new Date() } });

      await this.notifyFor(tx, order.customerId, order.storeId, order.number, orderId, to);
    };
    if (opts.tx) await run(opts.tx);
    else await this.prisma.$transaction(run);
    return this.detail(orderId);
  }

  private async notifyFor(tx: Tx, customerId: string, storeId: string, number: string, orderId: string, to: OrderStatus) {
    const label = orderStatusLabel.pt[to];
    await this.notifications.notify(customerId, `Encomenda ${number}`, label, orderId, tx);
    if (to === 'CONFIRMED' || to === 'CANCELLED') {
      const staff = await tx.storeMember.findMany({ where: { storeId, role: { in: ['OWNER', 'MANAGER', 'EMPLOYEE'] } } });
      const title = to === 'CONFIRMED' ? `Nova encomenda ${number}` : `Encomenda ${number} cancelada`;
      for (const m of staff) await this.notifications.notify(m.userId, title, label, orderId, tx);
    }
  }
}
