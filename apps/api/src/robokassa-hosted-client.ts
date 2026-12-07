import { z } from 'zod';

const ROOT = 'https://auth.robokassa.ru/RecurringSubscriptionPage/Subscription/';
const SubscriberId = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);

// The customer-facing Robokassa subscription form uses these two operations.
// Keep this adapter isolated: they are not part of the published Merchant API.
// Observed in the official form on 2026-12-07; contract changes must fail closed.
export class HostedSubscriptionClient {
  constructor(private readonly transport: typeof fetch = fetch) {}

  private async post(operation: string, values: Record<string, string>) {
    const response = await this.transport(ROOT + operation + '?' + new URLSearchParams(values), {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: { Accept: 'application/json' },
    });
    if (!response.ok || !response.body) throw new Error('PROVIDER_UNAVAILABLE');
    const reader = response.body.getReader();
    let text = '';
    let length = 0;
    const decoder = new TextDecoder();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > 8192) throw new Error('PROVIDER_RESPONSE_INVALID');
        text += decoder.decode(value, { stream: true });
      }
      return JSON.parse(text + decoder.decode()) as unknown;
    } finally {
      await reader.cancel().catch(() => undefined);
    }
  }

  async subscriber(subscriptionId: string, email: string) {
    z.string().uuid().parse(subscriptionId);
    z.string().email().parse(email);
    // GetOrCreate is the provider's idempotent email lookup, not a payment or
    // activation. Only use the immutable email already verified by LangPlot.
    return z
      .object({ subscriberId: SubscriberId })
      .parse(await this.post('SubscriberGetOrCreate', { subscriptionId, email })).subscriberId;
  }

  async stop(subscriptionId: string, subscriberId: string) {
    z.string().uuid().parse(subscriptionId);
    SubscriberId.parse(subscriberId);
    const result = await this.post('UnsubscribeSubscriber', { subscriptionId, subscriberId });
    // HTTP 200, a browser return, or a translated error message is not proof.
    if (!z.object({ success: z.literal(true) }).safeParse(result).success)
      throw new Error('PROVIDER_STOP_UNCONFIRMED');
  }
}
