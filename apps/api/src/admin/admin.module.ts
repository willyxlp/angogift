import { BadRequestException, Body, Controller, Get, Module, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
import { OrderStatus, StoreStatus } from '@prisma/client';
import { IsBoolean, IsEnum, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import * as bcrypt from 'bcryptjs';
import { normalisePhone } from '../common/util';
import { PrismaService } from '../prisma.service';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { AuditService, NotificationService } from '../common/audit.service';
import { OrdersModule } from '../orders/orders.module';
import { OrdersService } from '../orders/orders.service';
import { PaymentsService } from '../payments/payments.service';
import { TransitionDto } from '../orders/orders.dto';

class StoreStatusDto {
  @IsEnum(StoreStatus) status: StoreStatus;
  @IsOptional() @IsString() note?: string;
  @IsOptional() @IsInt() @Min(0) @Max(5000) commissionBps?: number;
  @IsOptional() @IsBoolean() isFeatured?: boolean;
}
class AssignDto { @IsString() courierId: string; @IsOptional() @IsInt() @Min(0) courierPay?: number; }
class ZoneDto { @IsString() municipality: string; @IsInt() @Min(0) fee: number; @IsOptional() @IsInt() etaMins?: number; @IsOptional() @IsBoolean() isActive?: boolean; }
class ProductModerationDto { @IsOptional() @IsBoolean() isRemoved?: boolean; @IsOptional() @IsBoolean() isFeatured?: boolean; @IsOptional() @IsString() note?: string; }
class CourierCreateDto {
  @IsString() @MinLength(2) @MaxLength(80) name: string;
  @IsString() phone: string;
  @IsIn(['mota', 'carro', 'bicicleta']) vehicle: string;
  @IsOptional() @IsString() @MaxLength(20) plate?: string;
  /** Needed only for a new account; an existing account keeps its password. */
  @IsOptional() @IsString() @MinLength(8) password?: string;
}
class CourierUpdateDto {
  @IsOptional() @IsBoolean() isVerified?: boolean;
  @IsOptional() @IsIn(['mota', 'carro', 'bicicleta']) vehicle?: string;
  @IsOptional() @IsString() @MaxLength(20) plate?: string;
}
class UserModerationDto { @IsBoolean() isSuspended: boolean; @IsOptional() @IsString() note?: string; }

/** Every admin action is role-gated and audit-logged (concept §13). */
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private ordersService: OrdersService,
    private paymentsService: PaymentsService,
    private notifications: NotificationService,
  ) {}

  @Get('metrics') async metrics(@Query('days') daysRaw?: string) {
    const days = Math.min(Math.max(Number(daysRaw) || 30, 1), 366);
    const since = new Date(Date.now() - days * 86_400_000);
    const [orders, payments, activeStores, pendingStores, customers] = await Promise.all([
      this.prisma.order.findMany({ where: { createdAt: { gte: since } }, select: { status: true, total: true, commission: true, deliveryFee: true, fulfilment: true, customerId: true, deliveryMunicipality: true } }),
      this.prisma.payment.groupBy({ by: ['status'], where: { createdAt: { gte: since } }, _count: true }),
      this.prisma.store.count({ where: { status: 'APPROVED' } }),
      this.prisma.store.count({ where: { status: 'PENDING' } }),
      this.prisma.user.count({ where: { role: 'CUSTOMER' } }),
    ]);
    const delivered = orders.filter((o) => o.status === 'DELIVERED');
    const paid = orders.filter((o) => o.status !== 'AWAITING_PAYMENT');
    const gmv = delivered.reduce((s, o) => s + o.total, 0);
    const commission = delivered.reduce((s, o) => s + o.commission, 0);
    const platformDeliveryRevenue = delivered.filter((o) => o.fulfilment === 'PLATFORM_DELIVERY').reduce((s, o) => s + o.deliveryFee, 0);
    const perCustomer = new Map<string, number>();
    for (const o of paid) perCustomer.set(o.customerId, (perCustomer.get(o.customerId) ?? 0) + 1);
    const byArea = new Map<string, number>();
    for (const o of paid) if (o.deliveryMunicipality) byArea.set(o.deliveryMunicipality, (byArea.get(o.deliveryMunicipality) ?? 0) + 1);
    const pay = Object.fromEntries(payments.map((p) => [p.status, p._count]));
    const payTotal = (pay.CONFIRMED ?? 0) + (pay.FAILED ?? 0);
    const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
    return {
      days,
      totalOrders: paid.length,
      deliveredOrders: delivered.length,
      gmv,
      platformRevenue: commission + platformDeliveryRevenue,
      commission,
      platformDeliveryRevenue,
      averageOrderValue: delivered.length ? Math.round(gmv / delivered.length) : 0,
      activeCustomers: perCustomer.size,
      repeatPurchaseRate: pct([...perCustomer.values()].filter((n) => n > 1).length, perCustomer.size),
      totalCustomers: customers,
      activeStores,
      pendingStores,
      deliveryCompletionRate: pct(delivered.length, paid.filter((o) => !['CANCELLED', 'REJECTED'].includes(o.status)).length),
      cancellationRate: pct(paid.filter((o) => ['CANCELLED', 'REJECTED'].includes(o.status)).length, paid.length),
      paymentSuccessRate: pct(pay.CONFIRMED ?? 0, payTotal),
      paymentFailureRate: pct(pay.FAILED ?? 0, payTotal),
      ordersByArea: Object.fromEntries(byArea),
    };
  }

  // ---------- Stores ----------
  @Get('stores') stores(@Query('status') status?: StoreStatus) {
    return this.prisma.store.findMany({
      where: { status },
      include: { members: { where: { role: 'OWNER' }, include: { user: { select: { name: true, phone: true } } } }, _count: { select: { products: true, orders: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Patch('stores/:id') async setStoreStatus(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: StoreStatusDto) {
    const { note, ...data } = dto;
    const store = await this.prisma.store.update({ where: { id }, data, include: { members: { where: { role: 'OWNER' } } } });
    await this.audit.log(u.id, 'store.status', 'Store', id, { ...dto });
    for (const m of store.members) {
      await this.notifications.notify(m.userId, `Loja ${store.name}`, `Estado: ${store.status}${note ? ` — ${note}` : ''}`);
    }
    return store;
  }

  // ---------- Products ----------
  @Get('products') products(@Query('q') q?: string) {
    return this.prisma.product.findMany({
      where: q ? { name: { contains: q, mode: 'insensitive' } } : undefined,
      include: { store: { select: { name: true } }, category: true },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });
  }

  @Patch('products/:id') async moderateProduct(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: ProductModerationDto) {
    const { note, ...data } = dto;
    const p = await this.prisma.product.update({ where: { id }, data });
    await this.audit.log(u.id, 'product.moderate', 'Product', id, { ...dto });
    return p;
  }

  // ---------- Users & couriers ----------
  @Get('users') users(@Query('q') q?: string, @Query('role') role?: 'CUSTOMER' | 'COURIER' | 'ADMIN') {
    return this.prisma.user.findMany({
      where: {
        role,
        ...(q && { OR: [{ name: { contains: q, mode: 'insensitive' } }, { phone: { contains: q } }, { email: { contains: q, mode: 'insensitive' } }] }),
      },
      select: { id: true, name: true, phone: true, email: true, role: true, isSuspended: true, createdAt: true, courierProfile: true, _count: { select: { orders: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  @Patch('users/:id') async moderateUser(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: UserModerationDto) {
    if (id === u.id) throw new BadRequestException('Não pode suspender a sua própria conta');
    const user = await this.prisma.user.update({ where: { id }, data: { isSuspended: dto.isSuspended }, select: { id: true, isSuspended: true } });
    await this.audit.log(u.id, dto.isSuspended ? 'user.suspend' : 'user.restore', 'User', id, { note: dto.note ?? null });
    return user;
  }

  @Get('couriers') couriers(@Query('all') all?: string) {
    return this.prisma.user.findMany({
      where: { role: 'COURIER', ...(all !== '1' && { isSuspended: false }) },
      select: {
        id: true, name: true, phone: true, isSuspended: true, createdAt: true, courierProfile: true,
        _count: { select: { courierDeliveries: { where: { deliveredAt: null, order: { status: { notIn: ['CANCELLED', 'REJECTED'] } } } } } },
      },
      orderBy: { name: 'asc' },
    });
  }

  /** Add a delivery operator: a new account, or an existing customer account by phone. */
  @Post('couriers') async addCourier(@CurrentUser() u: AuthUser, @Body() dto: CourierCreateDto) {
    const phone = normalisePhone(dto.phone);
    const existing = await this.prisma.user.findUnique({ where: { phone } });
    if (existing && existing.role !== 'CUSTOMER') throw new BadRequestException(existing.role === 'COURIER' ? 'Este número já é de um estafeta' : 'Este número pertence a um administrador');
    if (existing && (await this.prisma.storeMember.count({ where: { userId: existing.id } }))) throw new BadRequestException('Este número pertence à equipa de uma loja');
    if (!existing && !dto.password) throw new BadRequestException('Indique uma palavra-passe inicial (mínimo 8 caracteres)');
    const profile = { vehicle: dto.vehicle, plate: dto.plate || null, isVerified: true };
    const user = existing
      ? await this.prisma.user.update({ where: { id: existing.id }, data: { role: 'COURIER', courierProfile: { upsert: { create: profile, update: profile } } }, select: { id: true } })
      : await this.prisma.user.create({
          data: { name: dto.name.trim(), phone, role: 'COURIER', passwordHash: await bcrypt.hash(dto.password!, 10), courierProfile: { create: profile } },
          select: { id: true },
        });
    await this.audit.log(u.id, 'courier.add', 'User', user.id, { existing: !!existing });
    return user;
  }

  @Patch('couriers/:id') async updateCourier(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: CourierUpdateDto) {
    const c = await this.prisma.courierProfile.findUnique({ where: { userId: id } });
    if (!c) throw new NotFoundException('Estafeta não encontrado');
    const updated = await this.prisma.courierProfile.update({
      where: { userId: id },
      data: { isVerified: dto.isVerified, vehicle: dto.vehicle, ...(dto.plate !== undefined && { plate: dto.plate || null }), ...(dto.isVerified === false && { isOnline: false }) },
    });
    await this.audit.log(u.id, 'courier.update', 'User', id, { ...dto });
    return updated;
  }

  // ---------- Orders & deliveries ----------
  @Get('orders') orders(@Query('q') q?: string, @Query('status') status?: OrderStatus) {
    return this.prisma.order.findMany({
      where: {
        status,
        ...(q && { OR: [{ number: { contains: q, mode: 'insensitive' } }, { store: { name: { contains: q, mode: 'insensitive' } } }, { customer: { name: { contains: q, mode: 'insensitive' } } }, { customer: { phone: { contains: q } } }] }),
      },
      include: {
        store: { select: { name: true } },
        customer: { select: { name: true, phone: true } },
        payments: { select: { status: true, method: true } },
        delivery: { include: { courier: { select: { name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  @Get('orders/:id') async order(@Param('id') id: string) {
    const [order, audit] = await Promise.all([
      this.ordersService.detail(id),
      this.prisma.auditLog.findMany({ where: { entityType: 'Order', entityId: id }, orderBy: { createdAt: 'asc' } }),
    ]);
    return { ...order, audit };
  }

  @Post('orders/:id/transition') async transition(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: TransitionDto) {
    return this.ordersService.transition(id, dto.to, { type: 'ADMIN', userId: u.id }, { note: dto.note });
  }

  /** Phase 1 delivery is manual: ops assigns a courier from this dashboard. */
  @Post('orders/:id/assign') async assign(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: AssignDto) {
    const courier = await this.prisma.user.findFirst({ where: { id: dto.courierId, role: 'COURIER', isSuspended: false }, include: { courierProfile: true } });
    if (!courier) throw new NotFoundException('Estafeta não encontrado');
    if (!courier.courierProfile?.isVerified) throw new BadRequestException('Este estafeta ainda não foi verificado');
    const delivery = await this.prisma.delivery.findUnique({ where: { orderId: id } });
    if (!delivery) throw new BadRequestException('Esta encomenda não usa entrega da plataforma');
    if (delivery.deliveredAt) throw new BadRequestException('Entrega já concluída');
    const updated = await this.prisma.delivery.update({
      where: { orderId: id },
      data: { courierId: courier.id, assignedAt: new Date(), courierPay: dto.courierPay ?? Math.round(delivery.fee * 0.7) },
    });
    await this.audit.log(u.id, 'delivery.assign', 'Order', id, { courierId: courier.id });
    const order = await this.prisma.order.findUnique({ where: { id }, select: { number: true, store: { select: { name: true } } } });
    await this.notifications.notify(courier.id, 'Nova entrega atribuída', `Encomenda ${order?.number ?? id} · recolher em ${order?.store.name ?? 'loja'}`, id);
    return updated;
  }

  // ---------- Payments ----------
  @Get('payments') payments(@Query('status') status?: 'PENDING' | 'CONFIRMED' | 'FAILED' | 'CANCELLED' | 'REFUNDED') {
    return this.prisma.payment.findMany({
      where: { status },
      include: { order: { select: { number: true, status: true, store: { select: { name: true } } } }, _count: { select: { webhookEvents: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  @Post('payments/:id/refresh') refresh(@Param('id') id: string) { return this.paymentsService.refresh(id); }

  /** Payments that need a human: confirmed after cancellation, amount mismatches, rejected webhooks. */
  @Get('payments/issues') async issues() {
    const [flags, badWebhooks] = await Promise.all([
      this.prisma.auditLog.findMany({ where: { action: { in: ['payment.needs_refund', 'payment.amount_mismatch'] } }, orderBy: { createdAt: 'desc' }, take: 100 }),
      this.prisma.paymentWebhookEvent.findMany({ where: { signatureOk: false }, orderBy: { createdAt: 'desc' }, take: 100 }),
    ]);
    return { flags, badWebhooks };
  }

  @Get('settlements') async settlements() {
    const rows = await this.prisma.order.groupBy({
      by: ['storeId'],
      where: { status: 'DELIVERED' },
      _sum: { total: true, commission: true, storeEarnings: true },
      _count: true,
    });
    const stores = await this.prisma.store.findMany({ where: { id: { in: rows.map((r) => r.storeId) } }, select: { id: true, name: true } });
    return rows.map((r) => ({ store: stores.find((s) => s.id === r.storeId), orders: r._count, ...r._sum }));
  }

  // ---------- Config ----------
  @Get('zones') zones() { return this.prisma.deliveryZone.findMany({ orderBy: { municipality: 'asc' } }); }
  @Post('zones') async upsertZone(@CurrentUser() u: AuthUser, @Body() dto: ZoneDto) {
    const z = await this.prisma.deliveryZone.upsert({ where: { municipality: dto.municipality }, create: dto, update: dto });
    await this.audit.log(u.id, 'zone.upsert', 'DeliveryZone', z.id, { ...dto });
    return z;
  }

  @Get('audit') auditLog(@Query('entityType') entityType?: string) {
    return this.prisma.auditLog.findMany({ where: { entityType }, orderBy: { createdAt: 'desc' }, take: 200 });
  }
}

@Module({ imports: [OrdersModule], controllers: [AdminController] })
export class AdminModule {}
