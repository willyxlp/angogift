import { BadRequestException, Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { AuditService } from '../common/audit.service';
import { normalisePhone } from '../common/util';
import { OrdersService } from '../orders/orders.service';
import { PaymentGateway } from './payment-gateway.service';
import { ProviderStatus } from './providers/payment-provider';
import { PayDto } from '../orders/orders.dto';

@Injectable()
export class PaymentsService {
  private log = new Logger(PaymentsService.name);

  constructor(
    private prisma: PrismaService,
    private gateway: PaymentGateway,
    private orders: OrdersService,
    private audit: AuditService,
  ) {}

  /** Customer starts paying for an order. Safe to call again after a failed attempt. */
  async initiate(orderId: string, customerId: string, dto: PayDto) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { payments: true } });
    if (!order || order.customerId !== customerId) throw new NotFoundException('Encomenda não encontrada');
    if (order.status !== 'AWAITING_PAYMENT') throw new BadRequestException('Esta encomenda já não aguarda pagamento');
    const pending = order.payments.find((p) => p.status === 'PENDING' && p.method === dto.method);
    if (pending) return { payment: pending, instructions: 'Já existe um pagamento pendente. Aprove-o no seu telefone.' };
    if (order.payments.some((p) => p.status === 'CONFIRMED')) throw new BadRequestException('Encomenda já paga');

    const provider = this.gateway.forMethod(dto.method);
    const phone = dto.phone ? normalisePhone(dto.phone) : undefined;
    const payment = await this.prisma.payment.create({
      data: { orderId, method: dto.method, provider: provider.name, amount: order.total, phone },
    });
    let result;
    try {
      result = await provider.initiate({ paymentId: payment.id, orderNumber: order.number, amount: order.total, phone });
    } catch (e) {
      await this.prisma.payment.update({ where: { id: payment.id }, data: { status: 'FAILED', failureReason: (e as Error).message } });
      throw new BadRequestException((e as Error).message);
    }
    const updated = await this.prisma.payment.update({
      where: { id: payment.id },
      data: { providerReference: result.providerReference },
    });
    if (result.confirmImmediately) {
      await this.orders.transition(orderId, 'CONFIRMED', { type: 'SYSTEM' }, { note: `Pagamento: ${dto.method}` });
    }
    return { payment: updated, instructions: result.instructions, expiresAt: result.expiresAt };
  }

  /**
   * Provider callback. Every event is recorded; only signed events change state;
   * duplicate deliveries are ignored via the (provider, eventId) unique key.
   */
  async handleWebhook(providerName: string, rawBody: Buffer | undefined, headers: Record<string, string | string[] | undefined>) {
    const provider = this.gateway.byName(providerName);
    if (!provider || !rawBody) throw new NotFoundException();
    const verified = provider.verifyWebhook(rawBody, headers);
    let payload: Prisma.InputJsonValue;
    try { payload = JSON.parse(rawBody.toString('utf8')); } catch { payload = { raw: rawBody.toString('utf8').slice(0, 2000) }; }

    if (!verified) {
      await this.prisma.paymentWebhookEvent.create({
        data: { provider: providerName, eventId: `invalid-${Date.now()}-${Math.random()}`, signatureOk: false, payload },
      });
      this.log.warn(`Rejected unsigned webhook from ${providerName}`);
      throw new UnauthorizedException('Assinatura inválida');
    }

    const payment = await this.prisma.payment.findUnique({ where: { providerReference: verified.providerReference } });
    try {
      await this.prisma.paymentWebhookEvent.create({
        data: { provider: providerName, eventId: verified.eventId, paymentId: payment?.id, signatureOk: true, payload },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return { ok: true, duplicate: true };
      throw e;
    }
    if (!payment) {
      this.log.warn(`Webhook for unknown reference ${verified.providerReference}`);
      return { ok: true, unknown: true };
    }
    if (verified.status === 'CONFIRMED' && verified.amount !== payment.amount) {
      await this.applyStatus(payment.id, 'FAILED', `Valor divergente: recebido ${verified.amount}, esperado ${payment.amount}`);
      await this.audit.log(null, 'payment.amount_mismatch', 'Payment', payment.id, { received: verified.amount, expected: payment.amount });
    } else {
      await this.applyStatus(payment.id, verified.status, verified.failureReason);
    }
    await this.prisma.paymentWebhookEvent.update({
      where: { provider_eventId: { provider: providerName, eventId: verified.eventId } },
      data: { processedAt: new Date() },
    });
    return { ok: true };
  }

  /** Authenticated status check with the provider (used by the app's "check payment" button and reconciliation). */
  async refresh(paymentId: string, customerId?: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId }, include: { order: true } });
    if (!payment || (customerId && payment.order.customerId !== customerId)) throw new NotFoundException();
    if (payment.status === 'PENDING' && payment.providerReference) {
      const provider = this.gateway.byName(payment.provider);
      if (provider) {
        const status = await provider.fetchStatus(payment.providerReference);
        if (status !== 'PENDING') await this.applyStatus(payment.id, status);
      }
    }
    return this.prisma.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { order: { select: { id: true, status: true, number: true } } } });
  }

  /** Idempotent: only a PENDING payment can move, so a replayed confirmation does nothing. */
  private async applyStatus(paymentId: string, status: ProviderStatus, reason?: string) {
    if (status === 'PENDING') return;
    await this.prisma.$transaction(async (tx) => {
      const res = await tx.payment.updateMany({
        where: { id: paymentId, status: 'PENDING' },
        data: { status, failureReason: reason, ...(status === 'CONFIRMED' && { confirmedAt: new Date() }) },
      });
      if (res.count === 0) return;
      const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { order: true } });
      await this.audit.log(null, `payment.${status.toLowerCase()}`, 'Payment', paymentId, { reason: reason ?? null }, tx);
      if (status === 'CONFIRMED') {
        if (payment.order.status === 'AWAITING_PAYMENT') {
          await this.orders.transition(payment.orderId, 'CONFIRMED', { type: 'SYSTEM' }, { note: 'Pagamento confirmado pelo fornecedor', tx });
        } else {
          // Paid after the order was cancelled: flag for refund instead of reviving it.
          await this.audit.log(null, 'payment.needs_refund', 'Payment', paymentId, { orderStatus: payment.order.status }, tx);
        }
      }
    });
  }
}
