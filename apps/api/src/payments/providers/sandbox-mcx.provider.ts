import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { PaymentProvider, ProviderStatus, VerifiedWebhook } from './payment-provider';

export const SIGNATURE_HEADER = 'x-mcx-signature';

export function sign(body: string | Buffer, secret: string): string {
  return createHmac('sha256', secret).update(body).digest('hex');
}

/**
 * Simulates the Multicaixa Express push-to-phone flow so the full order and
 * payment lifecycle can be built and tested before provider access exists.
 *
 * Flow: initiate() -> customer "approves on phone" (POST /payments/sandbox/:ref/approve)
 * -> sandbox sends a signed webhook to /payments/webhooks/sandbox -> backend verifies
 * signature and amount, then confirms the order. Same path a real provider will use.
 *
 * Replace with a real adapter (e.g. EMIS GPO or an authorised aggregator) once
 * credentials, docs and a test environment are confirmed.
 */
export class SandboxMulticaixaProvider implements PaymentProvider {
  readonly name = 'sandbox';
  readonly method = 'MULTICAIXA_EXPRESS' as const;
  private state = new Map<string, { status: ProviderStatus; amount: number }>();

  constructor(private secret: string) {}

  async initiate(input: { amount: number; phone?: string }) {
    if (!input.phone) throw new Error('Multicaixa Express requer número de telefone');
    const providerReference = `SBX-${randomUUID()}`;
    this.state.set(providerReference, { status: 'PENDING', amount: input.amount });
    return {
      providerReference,
      instructions: `Abra a app Multicaixa Express no telefone ${input.phone} e aprove o pagamento. Tem 5 minutos.`,
      expiresAt: new Date(Date.now() + 5 * 60_000),
    };
  }

  verifyWebhook(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): VerifiedWebhook | null {
    const sig = headers[SIGNATURE_HEADER];
    if (typeof sig !== 'string') return null;
    const expected = Buffer.from(sign(rawBody, this.secret), 'hex');
    const got = Buffer.from(sig, 'hex');
    if (got.length !== expected.length || !timingSafeEqual(got, expected)) return null;
    const body = JSON.parse(rawBody.toString('utf8'));
    return {
      eventId: String(body.eventId),
      providerReference: String(body.reference),
      status: body.status,
      amount: Number(body.amount),
      failureReason: body.reason,
    };
  }

  async fetchStatus(ref: string): Promise<ProviderStatus> {
    return this.state.get(ref)?.status ?? 'PENDING';
  }

  async refund(ref: string) {
    if (!this.state.has(ref)) throw new Error('Referência desconhecida');
  }

  /** Test helper: what the provider would POST to us when the customer acts on their phone. */
  simulate(ref: string, status: 'CONFIRMED' | 'FAILED', amountOverride?: number): { body: string; signature: string } {
    const s = this.state.get(ref);
    if (!s) throw new Error('Referência desconhecida');
    s.status = status;
    const body = JSON.stringify({
      eventId: randomUUID(),
      reference: ref,
      status,
      amount: amountOverride ?? s.amount,
      reason: status === 'FAILED' ? 'Recusado pelo cliente' : undefined,
    });
    return { body, signature: sign(body, this.secret) };
  }
}
