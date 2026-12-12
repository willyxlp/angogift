import { Body, Controller, Get, Headers, HttpCode, Module, Param, Post, Req } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { AuthUser, CurrentUser, Public } from '../common/auth';
import { CheckoutDto, PayDto } from './orders.dto';
import { OrdersService } from './orders.service';
import { PaymentGateway } from '../payments/payment-gateway.service';
import { PaymentsService } from '../payments/payments.service';
import { SandboxController } from '../payments/sandbox.controller';
import { PAYMENT_PROVIDERS, PaymentProvider } from '../payments/providers/payment-provider';
import { SandboxMulticaixaProvider } from '../payments/providers/sandbox-mcx.provider';
import { CashOnDeliveryProvider } from '../payments/providers/cash.provider';

@Controller('orders')
export class OrdersController {
  constructor(private orders: OrdersService, private payments: PaymentsService) {}

  @Post('quote') quote(@Body() dto: CheckoutDto) { return this.orders.quote(dto); }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post() checkout(@CurrentUser() u: AuthUser, @Body() dto: CheckoutDto, @Headers('idempotency-key') key?: string) {
    return this.orders.checkout(u.id, dto, key);
  }

  @Get() mine(@CurrentUser() u: AuthUser) { return this.orders.listForCustomer(u.id); }
  @Get(':id') one(@CurrentUser() u: AuthUser, @Param('id') id: string) { return this.orders.forCustomer(id, u.id); }

  @Post(':id/cancel') async cancel(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    await this.orders.forCustomer(id, u.id);
    return this.orders.transition(id, 'CANCELLED', { type: 'CUSTOMER', userId: u.id }, { note: 'Cancelado pelo cliente' });
  }

  @Post(':id/dispute') async dispute(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body('note') note: string) {
    await this.orders.forCustomer(id, u.id);
    return this.orders.transition(id, 'DISPUTED', { type: 'CUSTOMER', userId: u.id }, { note });
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post(':id/pay') pay(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: PayDto) {
    return this.payments.initiate(id, u.id, dto);
  }
}

@Controller('payments')
export class PaymentsController {
  constructor(private payments: PaymentsService, private gateway: PaymentGateway) {}

  @Public() @Get('methods') methods() { return this.gateway.enabledMethods(); }

  @Post(':id/refresh') refresh(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.payments.refresh(id, u.id);
  }

  /** Provider callbacks. Body is verified against the raw bytes, so main.ts enables rawBody. */
  @Public() @HttpCode(200)
  @Post('webhooks/:provider')
  webhook(@Param('provider') provider: string, @Req() req: { rawBody?: Buffer; headers: Record<string, string> }) {
    return this.payments.handleWebhook(provider, req.rawBody, req.headers);
  }
}

@Module({
  controllers: [OrdersController, PaymentsController, SandboxController],
  providers: [
    OrdersService,
    PaymentsService,
    PaymentGateway,
    {
      provide: PAYMENT_PROVIDERS,
      inject: [ConfigService],
      useFactory: (config: ConfigService): PaymentProvider[] => {
        const providers: PaymentProvider[] = [];
        const mcx = config.get('MCX_PROVIDER', 'sandbox');
        if (mcx === 'sandbox') providers.push(new SandboxMulticaixaProvider(config.getOrThrow('MCX_WEBHOOK_SECRET')));
        // else if (mcx === 'emis-gpo') providers.push(new EmisGpoProvider(...)) once credentials are issued.
        if (config.get('PAYMENTS_COD_ENABLED', 'true') === 'true') providers.push(new CashOnDeliveryProvider());
        return providers;
      },
    },
  ],
  exports: [OrdersService, PaymentsService],
})
export class OrdersModule {}
