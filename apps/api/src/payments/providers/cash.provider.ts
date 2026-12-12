import { randomUUID } from 'crypto';
import { PaymentProvider } from './payment-provider';

/** Cash on delivery: the order is confirmed straight away; money is collected at the door. */
export class CashOnDeliveryProvider implements PaymentProvider {
  readonly name = 'cash';
  readonly method = 'CASH_ON_DELIVERY' as const;

  async initiate() {
    return {
      providerReference: `COD-${randomUUID()}`,
      instructions: 'Pague em numerário ao receber a encomenda.',
      confirmImmediately: true,
    };
  }
  verifyWebhook() { return null; }
  async fetchStatus() { return 'PENDING' as const; }
  async refund() {}
}
