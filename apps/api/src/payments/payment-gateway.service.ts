import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { PaymentMethod } from '@prisma/client';
import { PAYMENT_PROVIDERS, PaymentProvider } from './providers/payment-provider';

/** Looks up the active adapter for a method (one per method) or by provider name. */
@Injectable()
export class PaymentGateway {
  constructor(@Inject(PAYMENT_PROVIDERS) private providers: PaymentProvider[]) {}

  forMethod(method: PaymentMethod): PaymentProvider {
    const p = this.providers.find((x) => x.method === method);
    if (!p) throw new BadRequestException('Método de pagamento indisponível');
    return p;
  }

  byName(name: string): PaymentProvider | undefined {
    return this.providers.find((x) => x.name === name);
  }

  enabledMethods(): PaymentMethod[] {
    return [...new Set(this.providers.map((p) => p.method))];
  }

  async refund(method: PaymentMethod, providerName: string, ref: string, amount: number) {
    const p = this.byName(providerName) ?? this.forMethod(method);
    await p.refund(ref, amount);
  }
}
