import { it, expect, vi } from 'vitest';
import { HostedSubscriptionClient } from '../../apps/api/src/robokassa-hosted-client';
const plan = 'bd37398d-1179-44f3-a40c-720a45720f17';
const subscriber = 'b7be11f0-6300-4593-b955-918ef8e29fb1';

it('uses only the official HTTPS customer endpoints and encodes the verified email', async () => {
  const transport = vi.fn(async (_input: unknown, _init?: RequestInit) =>
    Response.json({ subscriberId: subscriber }),
  );
  const client = new HostedSubscriptionClient(transport);
  expect(await client.subscriber(plan, 'learner+tag@example.ru')).toBe(subscriber);
  const [input, init] = transport.mock.calls[0]!;
  const url = new URL(String(input));
  expect(url.origin).toBe('https://auth.robokassa.ru');
  expect(url.pathname).toBe('/RecurringSubscriptionPage/Subscription/SubscriberGetOrCreate');
  expect(url.searchParams.get('email')).toBe('learner+tag@example.ru');
  expect(url.searchParams.get('subscriptionId')).toBe(plan);
  expect(init).toMatchObject({ method: 'POST', redirect: 'error' });
  expect(init?.signal).toBeInstanceOf(AbortSignal);
  transport.mockResolvedValueOnce(Response.json({ success: true }));
  await client.stop(plan, subscriber);
  const stop = new URL(String(transport.mock.calls[1]![0]));
  expect(stop.pathname).toBe('/RecurringSubscriptionPage/Subscription/UnsubscribeSubscriber');
  expect(stop.searchParams.get('subscriberId')).toBe(subscriber);
});

it('refuses redirects, HTTP failures, HTML, and ambiguous acknowledgements', async () => {
  for (const response of [
    new Response('', { status: 302, headers: { Location: 'https://other.invalid' } }),
    Response.json({ success: true }, { status: 503 }),
    new Response('<html>login required</html>'),
    Response.json({ success: false, message: 'Already inactive' }),
    Response.json({ success: 'true' }),
    Response.json({ ok: true }),
  ]) {
    const client = new HostedSubscriptionClient(async () => response);
    await expect(client.stop(plan, subscriber)).rejects.toThrow();
  }
});

it('rejects invalid targets and unexpected subscriber lookup responses', async () => {
  const transport = vi.fn(async () => Response.json({ subscriberId: '<invalid>' }));
  const client = new HostedSubscriptionClient(transport);
  await expect(client.stop('https://other.invalid/', subscriber)).rejects.toThrow();
  await expect(client.stop(plan, '../../other')).rejects.toThrow();
  expect(transport).not.toHaveBeenCalled();
  await expect(client.subscriber(plan, 'learner@example.ru')).rejects.toThrow();
});

it('bounds provider response size instead of trusting Content-Length', async () => {
  const client = new HostedSubscriptionClient(async () => new Response(' '.repeat(8193)));
  await expect(client.stop(plan, subscriber)).rejects.toThrow('PROVIDER_RESPONSE_INVALID');
});
