import { PaymentMethod } from '@prisma/client';

export type ProviderStatus = 'PENDING' | 'CONFIRMED' | 'FAILED' | 'CANCELLED';

export interface InitiateResult {
  providerReference: string;
  /** Shown to the customer, e.g. "Aprove o pagamento na app Multicaixa Express". */
  instructions: string;
  expiresAt?: Date;
  /** True when the order is confirmed without waiting for money (cash on delivery). */
  confirmImmediately?: boolean;
}

export interface VerifiedWebhook {
  eventId: string;
  providerReference: string;
  status: ProviderStatus;
  amount: number;
  failureReason?: string;
}

/**
 * Every payment provider sits behind this interface (concept §19), so adding
 * EMIS GPO, another aggregator, or card payments later doesn't touch orders.
 */
export interface PaymentProvider {
  readonly name: string;
  readonly method: PaymentMethod;
  initiate(input: { paymentId: string; orderNumber: string; amount: number; phone?: string }): Promise<InitiateResult>;
  /** Returns null when the signature is invalid. Must never trust an unsigned body. */
  verifyWebhook(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): VerifiedWebhook | null;
  /** Authenticated status check against the provider, used for polling and reconciliation. */
  fetchStatus(providerReference: string): Promise<ProviderStatus>;
  refund(providerReference: string, amount: number): Promise<void>;
}

export const PAYMENT_PROVIDERS = Symbol('PAYMENT_PROVIDERS');
