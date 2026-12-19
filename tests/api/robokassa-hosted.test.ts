import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import { randomUUID, createSign, createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { Server } from 'node:http';
import type { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { LEGAL_VERSION } from '../../packages/shared/src/index';
import { TEST_KEY, TEST_CERT, TEST_NOW } from './robokassa-result2-fixture';

vi.mock('../../apps/api/src/robokassa-certificate', async () => ({
  ROBOKASSA_CERTIFICATE: (await import('./robokassa-result2-fixture')).TEST_CERT,
}));
const schema = 'langplot_hosted_' + randomUUID().replaceAll('-', '');
let db: PrismaClient,
  server: Server,
  base = '';
let settings: (typeof import('../../apps/api/src/config'))['config'];
let verify: (typeof import('../../apps/api/src/robokassa-result2'))['verifyResult2'];
let worker: (typeof import('../../apps/api/src/robokassa-service'))['processRealBilling'];
let availability: (typeof import('../../apps/api/src/robokassa'))['robokassaAvailability'];
const realFetch = globalThis.fetch;
const external: string[] = [];
const states = new Map<string, { opKey: string; amount?: string; paidAt?: Date }>();
const codes = new Map<string, string>();
const subscribers = new Map<string, string>();
const stopTargets: string[] = [];
let stopFailure: 'none' | 'offline' | 'invalid' = 'none';
function payload(overrides: Record<string, unknown> = {}) {
  return {
    header: {
      type: 'PaymentStateNotification',
      version: '1.0.0',
      timestamp: String(Math.floor(Date.now() / 1000)),
    },
    data: {
      shop: 'qa-hosted',
      opKey: randomUUID(),
      invId: '700001',
      paymentMethod: 'BankCard',
      incSum: '499.00',
      state: 'OK',
      ...overrides,
    },
  };
}
function jwt(data: unknown, jose: unknown = { alg: 'RS256', typ: 'JWT' }) {
  const content = [jose, data]
    .map((v) => Buffer.from(JSON.stringify(v)).toString('base64url'))
    .join('.');
  return content + '.' + createSign('RSA-SHA256').update(content).end().sign(TEST_KEY, 'base64url');
}
async function call(route: string, method = 'GET', value?: unknown, cookie = '') {
  const response = await fetch(base + route, {
    method,
    headers: { 'Content-Type': 'application/json', Origin: settings.WEB_ORIGIN, Cookie: cookie },
    body: value === undefined ? undefined : JSON.stringify(value),
    redirect: 'manual',
  });
  const raw = await response.text();
  let data: any;
  try {
    data = JSON.parse(raw);
  } catch {
    data = raw;
  }
  return { status: response.status, data, headers: response.headers };
}
async function notify(token: string, raw = false) {
  const response = await fetch(base + '/billing/robokassa/subscriptions/result', {
    method: 'POST',
    headers: { 'Content-Type': raw ? 'application/jose' : 'application/json' },
    body: raw ? token : JSON.stringify(token),
  });
  return { status: response.status, text: await response.text() };
}
beforeAll(async () => {
  process.loadEnvFile(path.resolve('.env'));
  const url = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL!);
  url.searchParams.set('schema', schema);
  Object.assign(process.env, {
    DATABASE_URL: url.toString(),
    NODE_ENV: 'test',
    BILLING_MODE: 'robokassa',
    PAYMENTS_ENABLED: 'true',
    ROBOKASSA_SUBSCRIPTIONS_MODE: 'hosted',
    ROBOKASSA_TEST_MODE: 'false',
    ROBOKASSA_FISCAL_READY: 'true',
    ROBOKASSA_RECURRING_ENABLED: 'true',
    ROBOKASSA_MERCHANT_LOGIN: 'qa-hosted',
    ROBOKASSA_PASSWORD1: 'test-only-1',
    ROBOKASSA_PASSWORD2: 'test-only-2',
    ROBOKASSA_PASSWORD3: 'test-only-3',
    MAIL_PROVIDER: 'none',
    CHAT_PROVIDER: 'local',
    WEB_ORIGIN: 'http://localhost:3000',
    LOCAL_DEMO_MODE: 'true',
    TRUST_PROXY: '1',
  });
  execFileSync(
    process.execPath,
    [
      path.resolve('apps/api/node_modules/prisma/build/index.js'),
      'migrate',
      'deploy',
      '--schema',
      path.resolve('apps/api/prisma/schema.prisma'),
    ],
    { env: process.env, stdio: 'pipe', windowsHide: true },
  );
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.hostname === '127.0.0.1') return realFetch(input, init);
    external.push(url.origin + url.pathname);
    if (url.pathname.endsWith('/SubscriberGetOrCreate')) {
      expect(init?.method).toBe('POST');
      expect(url.hostname).toBe('auth.robokassa.ru');
      const email = url.searchParams.get('email')!;
      expect(
        await db.hostedSubscription.findFirst({
          where: { email, verifiedAt: { not: null }, consentAt: { not: null } },
        }),
      ).not.toBeNull();
      if (!subscribers.has(email)) subscribers.set(email, randomUUID());
      return Response.json({ subscriberId: subscribers.get(email) });
    }
    if (url.pathname.endsWith('/UnsubscribeSubscriber')) {
      expect(init?.method).toBe('POST');
      stopTargets.push(url.searchParams.get('subscriberId')!);
      if (stopFailure === 'offline') throw new Error('Simulated timeout after dispatch');
      if (stopFailure === 'invalid') return Response.json({ success: 'true' });
      return Response.json({ success: true });
    }
    if (url.pathname.endsWith('/OpStateExt')) {
      const state = states.get(url.searchParams.get('InvoiceID')!);
      return new Response(
        state
          ? `<OperationStateResponse><Result><Code>0</Code></Result><State><Code>100</Code><StateDate>${(state.paidAt ?? new Date()).toISOString()}</StateDate></State><Info><OutSum>${state.amount ?? '499.000000'}</OutSum><OpKey>${state.opKey}</OpKey><PaymentMethod><Code>BankCard</Code></PaymentMethod></Info></OperationStateResponse>`
          : '<Response><Result><Code>3</Code></Result></Response>',
      );
    }
    if (url.hostname === 'goapi.unisender.ru') {
      const message = JSON.parse(String(init?.body)).message;
      codes.set(message.recipients[0].email, /\d{6}/.exec(message.body.plaintext)![0]);
      return Response.json({ status: 'success', job_id: randomUUID() });
    }
    throw Error('EXTERNAL_NETWORK_FORBIDDEN');
  });
  ({ db } = await import('../../apps/api/src/db'));
  ({ config: settings } = await import('../../apps/api/src/config'));
  ({ verifyResult2: verify } = await import('../../apps/api/src/robokassa-result2'));
  ({ processRealBilling: worker } = await import('../../apps/api/src/robokassa-service'));
  ({ robokassaAvailability: availability } = await import('../../apps/api/src/robokassa'));
  const { app, finishRoutes } = await import('../../apps/api/src/app');
  (await import('../../apps/api/src/routes')).registerCoreRoutes();
  finishRoutes();
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((r) => server.on('listening', r));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Missing address');
  base = 'http://127.0.0.1:' + address.port + '/api';
}, 90000);
afterAll(async () => {
  if (server) await new Promise<void>((r) => server.close(() => r()));
  if (db) {
    if (!/^langplot_hosted_[a-f0-9]+$/.test(schema)) throw Error('Unsafe cleanup');
    await db.$executeRawUnsafe('DROP SCHEMA "' + schema + '" CASCADE');
    await db.$disconnect();
  }
  vi.unstubAllGlobals();
});

it('accepts JSON-string and raw compact JWS without browser authentication, deduplicating concurrent retries', async () => {
  const data = payload(),
    token = jwt(data);
  const responses = await Promise.all([notify(token), notify(token, true), notify(token)]);
  expect(responses.every((r) => r.status === 200 && r.text === 'OK700001')).toBe(true);
  expect(await db.robokassaNotification.count({ where: { opKey: data.data.opKey } })).toBe(1);
  expect(await db.billingOrder.count()).toBe(0);
});
it('rejects altered signatures, wrong shops, unsafe algorithms, key URLs and unsigned objects', async () => {
  const data = payload(),
    token = jwt(data);
  const parts = token.split('.');
  parts[1] = Buffer.from(JSON.stringify(payload({ incSum: '1.00' }))).toString('base64url');
  const before = await db.robokassaNotification.count();
  for (const invalid of [
    parts.join('.'),
    jwt(payload({ shop: 'other-shop' })),
    jwt(data, { alg: 'none' }),
    jwt(data, { alg: 'HS256' }),
    jwt(payload({ incSum: '999999999.00' })),
    jwt(data, { alg: 'RS256', jku: 'https://attacker.invalid/key' }),
  ])
    expect((await notify(invalid)).status).toBe(400);
  expect((await call('/billing/robokassa/subscriptions/result', 'POST', data)).status).toBe(400);
  expect(await db.robokassaNotification.count()).toBe(before);
});
it('validates certificate lifetime and timestamps, while permitting delayed provider retries', () => {
  const data = payload();
  data.header.timestamp = String(Math.floor(TEST_NOW.getTime() / 1000));
  expect(verify(jwt(data), 'qa-hosted', TEST_NOW, TEST_CERT).amount).toBe(49900);
  expect(() => verify(jwt(data), 'qa-hosted', new Date('2040-01-01'), TEST_CERT)).toThrow(
    'сертификат',
  );
  const future = structuredClone(data);
  future.header.timestamp = String(Number(future.header.timestamp) + 301);
  expect(() => verify(jwt(future), 'qa-hosted', TEST_NOW, TEST_CERT)).toThrow('время');
  expect(
    verify(jwt(data), 'qa-hosted', new Date(TEST_NOW.getTime() + 7 * 86400000), TEST_CERT).amount,
  ).toBe(49900);
});
it('does not count a HOLD as payment; conflicting retries do not overwrite stored financial data', async () => {
  const data = payload({ state: 'HOLD' });
  expect((await notify(jwt(data))).status).toBe(200);
  expect(
    (await db.robokassaNotification.findFirstOrThrow({ where: { opKey: data.data.opKey } })).status,
  ).toBe('IGNORED');
  const paid = payload();
  await notify(jwt(paid));
  expect((await notify(jwt({ ...paid, data: { ...paid.data, incSum: '998.00' } }))).status).toBe(
    409,
  );
  expect(
    (await db.robokassaNotification.findFirstOrThrow({ where: { opKey: paid.data.opKey } })).amount,
  ).toBe(49900);
  expect(await db.firstPayment.count()).toBe(0);
});
it('never uses a coincidentally matching local invoice number as a hosted subscriber identity', async () => {
  const user = await db.user.create({
    data: { email: randomUUID() + '@test.invalid', name: 'Collision' },
  });
  await db.billingAccount.create({ data: { userId: user.id, trialEndsAt: new Date(0) } });
  const plan = await db.billingPlan.findFirstOrThrow();
  const order = await db.billingOrder.create({
    data: {
      userId: user.id,
      provider: 'robokassa',
      merchantLogin: 'qa-hosted',
      requestId: randomUUID(),
      amount: 49900,
      hours: 720,
      planId: plan.id,
      legalVersion: LEGAL_VERSION,
      consentText: 'test',
      email: user.email!,
      autoRenew: false,
      accountRevision: 0,
    },
  });
  const data = payload({ invId: String(order.invoiceId) });
  expect((await notify(jwt(data))).status).toBe(200);
  expect((await db.billingOrder.findUniqueOrThrow({ where: { id: order.id } })).status).toBe(
    'PENDING',
  );
  expect(
    (await db.billingAccount.findUniqueOrThrow({ where: { userId: user.id } })).accessUntil,
  ).toBeNull();
  expect(await db.firstPayment.count()).toBe(0);
});
it('protects notification lists, payload exports and preserves pagination/filter totals', async () => {
  const registered = await call('/session/register', 'POST', {
    name: 'Inbox QA',
    email: randomUUID() + '@test.invalid',
    password: 'Inbox!42',
    legalVersion: LEGAL_VERSION,
    termsAccepted: true,
    personalDataConsent: true,
  });
  expect(registered.status).toBe(200);
  const cookie = registered.headers.get('set-cookie')!.split(';')[0]!;
  const user = await db.user.findUniqueOrThrow({ where: { email: registered.data.user.email } });
  const route = '/admin/billing/subscriptions/notifications';
  expect((await call(route)).status).toBe(401);
  expect((await call(route, 'GET', undefined, cookie)).status).toBe(403);
  await db.user.update({ where: { id: user.id }, data: { role: 'ADMIN' } });
  const first = (await call(route, 'GET', undefined, cookie)).data;
  expect(first.total).toBeGreaterThan(0);
  expect(first.rows[0]).not.toHaveProperty('payload');
  expect(
    (await call(route + '/' + first.rows[0].id + '/payload', 'GET', undefined, cookie)).status,
  ).toBe(403);
  await db.user.update({ where: { id: user.id }, data: { role: 'SUPERADMIN' } });
  expect(
    (await call(route + '/' + first.rows[0].id + '/payload', 'GET', undefined, cookie)).data.result2
      .header.type,
  ).toBe('PaymentStateNotification');
  await db.robokassaNotification.createMany({
    data: Array.from({ length: 35 }, (_, i) => ({
      shop: 'qa-hosted',
      opKey: randomUUID(),
      invoiceId: String(800000 + i),
      state: 'OK',
      amount: 49900,
      paymentMethod: 'BankCard',
      providerAt: new Date(),
      payload: {},
    })),
  });
  const result = await call(route + '?status=UNMATCHED&page=2', 'GET', undefined, cookie);
  expect(result.data.total).toBe(
    await db.robokassaNotification.count({ where: { status: 'UNMATCHED' } }),
  );
  expect(result.data.rows.length).toBe(result.data.total - 30);
  expect((await call(route + '?status=bad', 'GET', undefined, cookie)).status).toBe(400);
});
it('disables the LangPlot charge scheduler and checkout when hosted mode has not been fully configured', async () => {
  const user = await db.user.create({ data: { email: randomUUID() + '@test.invalid' } });
  await db.billingAccount.create({
    data: { userId: user.id, autoRenew: true, nextPaymentAt: new Date(0) },
  });
  const before = external.length;
  await worker();
  expect(external.slice(before).filter((u) => u.includes('/Recurring'))).toEqual([]);
  expect(availability()).toMatchObject({
    configured: false,
    recurringAvailable: false,
    subscriptionsMode: 'hosted',
  });
  const billing = await import('../../apps/api/src/billing-service');
  await expect(
    billing.createCheckout(user.id, {
      requestId: randomUUID(),
      planId: 'base',
      legalVersion: LEGAL_VERSION,
      accepted: true,
      email: user.email!,
      autoRenew: true,
      recurringConsent: true,
    }),
  ).rejects.toMatchObject({ code: 'HOSTED_SUBSCRIPTIONS_SETUP' });
});

function enableHosted() {
  Object.assign(settings, {
    ROBOKASSA_SUBSCRIPTION_ID: 'bd37398d-1179-44f3-a40c-720a45720f17',
    MAIL_PROVIDER: 'unisender-go',
    UNISENDER_GO_API_KEY: 'test-key',
    MAIL_FROM_EMAIL: 'billing@langplot.test',
    BILLING_EMAIL_ENABLED: 'true',
  });
}
async function buyer(role: 'USER' | 'SUPERADMIN' = 'USER') {
  const email = randomUUID() + '@test.invalid';
  const result = await call('/session/register', 'POST', {
    name: 'Hosted QA',
    email,
    password: 'Test!42',
    legalVersion: LEGAL_VERSION,
    termsAccepted: true,
    personalDataConsent: true,
  });
  expect(result.status).toBe(200);
  const id = result.data.user.id,
    cookie = result.headers.get('set-cookie')!.split(';')[0]!;
  if (role === 'SUPERADMIN')
    await db.user.updateMany({ where: { role: 'SUPERADMIN' }, data: { role: 'ADMIN' } });
  await db.user.update({ where: { id }, data: { role } });
  await db.billingAccount.update({
    where: { userId: id },
    data: { legacyFree: false, trialEndsAt: new Date(0) },
  });
  return { id, email, cookie };
}
const checkoutInput = () => ({
  requestId: randomUUID(),
  legalVersion: LEGAL_VERSION,
  accepted: true,
  recurringConsent: true,
});
async function verifyBuyer(user: Awaited<ReturnType<typeof buyer>>) {
  expect(
    (await call('/billing/hosted/email/code', 'POST', { requestId: randomUUID() }, user.cookie))
      .status,
  ).toBe(200);
  expect(
    (
      await call(
        '/billing/hosted/email/verify',
        'POST',
        { code: codes.get(user.email) },
        user.cookie,
      )
    ).status,
  ).toBe(200);
}
async function classic(invoice: string, email: string, ip = '185.59.216.65', sum = '499.000000') {
  const sign = createHash('sha256')
    .update(sum + ':' + invoice + ':' + settings.ROBOKASSA_PASSWORD2)
    .digest('hex');
  const response = await fetch(base + '/billing/robokassa/notification', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Forwarded-For': ip },
    body: new URLSearchParams({ InvId: invoice, OutSum: sum, EMail: email, SignatureValue: sign }),
  });
  return { status: response.status, text: await response.text() };
}
it('verifies the live signature and isolates a missing hosted email from one-time payments', async () => {
  const { refreshHostedHealth, hostedDiagnostics, RobokassaClient } =
    await import('../../apps/api/src/robokassa');
  enableHosted();
  // Use a separate test shop so previous inbox fixtures do not establish readiness.
  settings.ROBOKASSA_MERCHANT_LOGIN = 'qa-initial';
  await refreshHostedHealth(
    new RobokassaClient(settings, async () => new Response('<Result><Code>1</Code></Result>')),
  );
  expect(hostedDiagnostics()).toBe('signature');
  expect(availability().configured).toBe(false);
  await refreshHostedHealth();
  expect(availability()).toMatchObject({ configured: true, hostedCheckoutAvailable: true });
  const opKey = randomUUID();
  states.set('850001', { opKey });
  expect((await notify(jwt(payload({ shop: 'qa-initial', invId: '850001', opKey })))).status).toBe(
    200,
  );
  await refreshHostedHealth();
  expect(hostedDiagnostics()).toBe('missing_email');
  expect(availability()).toMatchObject({ configured: true, hostedCheckoutAvailable: false });
  expect((await classic('850001', 'check@test.invalid')).status).toBe(200);
  await refreshHostedHealth();
  expect(availability()).toMatchObject({ configured: true, hostedCheckoutAvailable: true });
  settings.ROBOKASSA_MERCHANT_LOGIN = 'qa-hosted';
});
it('keeps hosted checkout closed during the trial, including email verification requests', async () => {
  enableHosted();
  const user = await buyer();
  await db.billingAccount.update({
    where: { userId: user.id },
    data: { trialEndsAt: new Date(Date.now() + 600000) },
  });
  const code = await call(
    '/billing/hosted/email/code',
    'POST',
    { requestId: randomUUID() },
    user.cookie,
  );
  const order = await call('/billing/hosted/checkout', 'POST', checkoutInput(), user.cookie);
  for (const result of [code, order]) {
    expect(result.status).toBe(409);
    expect(result.data.error.code).toBe('BILLING_NOT_DUE');
  }
  expect(codes.has(user.email)).toBe(false);
  expect(await db.hostedSubscription.count({ where: { userId: user.id } })).toBe(0);
});
it('verifies mailbox ownership once, persists wrong-code attempts and opens checkout without admin activation', async () => {
  enableHosted();
  const user = await buyer();
  const requestId = randomUUID();
  expect(
    (await call('/billing/hosted/email/code', 'POST', { requestId }, user.cookie)).status,
  ).toBe(200);
  const code = codes.get(user.email)!;
  expect(
    (await call('/billing/hosted/email/code', 'POST', { requestId }, user.cookie)).status,
  ).toBe(200);
  expect(
    (await call('/billing/hosted/email/code', 'POST', { requestId: randomUUID() }, user.cookie))
      .status,
  ).toBe(429);
  for (let i = 0; i < 5; i++)
    expect(
      (await call('/billing/hosted/email/verify', 'POST', { code: '000000' }, user.cookie)).status,
    ).toBe(400);
  expect((await call('/billing/hosted/email/verify', 'POST', { code }, user.cookie)).status).toBe(
    400,
  );
  expect(
    (await db.hostedSubscription.findUniqueOrThrow({ where: { userId: user.id } })).codeAttempts,
  ).toBe(5);
  await db.hostedSubscription.update({
    where: { userId: user.id },
    data: { codeSentAt: new Date(0) },
  });
  expect(
    (await call('/billing/hosted/checkout', 'POST', checkoutInput(), user.cookie)).data.error.code,
  ).toBe('BILLING_EMAIL_REQUIRED');
  await verifyBuyer(user);
  expect((await call('/billing/availability')).data).toMatchObject({
    configured: true,
    recurringAvailable: false,
    subscriptionsMode: 'hosted',
    testMode: false,
  });
  const input = checkoutInput();
  expect(
    (
      await call(
        '/billing/hosted/checkout',
        'POST',
        { ...input, recurringConsent: false },
        user.cookie,
      )
    ).status,
  ).toBe(400);
  await db.billingAccount.update({
    where: { userId: user.id },
    data: { trialEndsAt: new Date(Date.now() + 600000) },
  });
  expect((await call('/billing/hosted/checkout', 'POST', input, user.cookie)).data.error.code).toBe(
    'BILLING_NOT_DUE',
  );
  await db.billingAccount.update({
    where: { userId: user.id },
    data: { trialEndsAt: new Date(0) },
  });
  expect((await call('/billing/hosted/checkout', 'POST', input, user.cookie)).status).toBe(200);
  expect((await call('/billing/hosted/checkout', 'POST', input, user.cookie)).status).toBe(200);
  expect(
    await db.billingConsent.count({ where: { userId: user.id, kind: 'HOSTED_RECURRING' } }),
  ).toBe(1);
  expect((await call('/billing', 'GET', undefined, user.cookie)).data.access).toBe(false);
});
let paidUser: Awaited<ReturnType<typeof buyer>>;
it('credits a student payment exactly once across callbacks without any admin action', async () => {
  const owner = await buyer();
  await verifyBuyer(owner);
  const checkout = await call('/billing/hosted/checkout', 'POST', checkoutInput(), owner.cookie);
  expect(checkout.data.checkoutUrl).toBe(
    'https://auth.robokassa.ru/RecurringSubscriptionPage/Subscription/Subscribe?SubscriptionId=' +
      settings.ROBOKASSA_SUBSCRIPTION_ID,
  );
  const opKey = randomUUID(),
    invoice = '900001';
  states.set(invoice, { opKey });
  expect((await classic(invoice, owner.email, '203.0.113.1')).status).toBe(403);
  expect((await notify(jwt(payload({ opKey, invId: invoice, incSum: '504.00' })))).status).toBe(
    200,
  );
  const results = await Promise.all([classic(invoice, owner.email), classic(invoice, owner.email)]);
  expect(results.map((r) => r.status)).toEqual([200, 200]);
  const row = await db.robokassaNotification.findFirstOrThrow({ where: { opKey } });
  expect(row).toMatchObject({
    source: 'BOTH',
    status: 'APPLIED',
    amount: 50400,
    settlementAmount: 49900,
  });
  expect(await db.billingOrder.count({ where: { providerPaymentId: opKey } })).toBe(1);
  expect(await db.firstPayment.count({ where: { userId: owner.id } })).toBe(1);
  const single = await buyer();
  const singlePlan = await db.billingPlan.findFirstOrThrow({ where: { active: true } });
  const oneTime = await call(
    '/billing/checkout',
    'POST',
    {
      requestId: randomUUID(),
      planId: singlePlan.id,
      legalVersion: LEGAL_VERSION,
      accepted: true,
      email: single.email,
      autoRenew: false,
      recurringConsent: false,
    },
    single.cookie,
  );
  expect(oneTime.status).toBe(200);
  expect(await db.billingOrder.findUnique({ where: { id: oneTime.data.orderId } })).toMatchObject({
    autoRenew: false,
    providerInvoiceId: null,
  });
  paidUser = await buyer();
  await verifyBuyer(paidUser);
  expect(
    (await call('/billing/hosted/checkout', 'POST', checkoutInput(), paidUser.cookie)).status,
  ).toBe(200);
  const payment = randomUUID();
  states.set('900002', { opKey: payment });
  expect((await classic('900002', paidUser.email)).status).toBe(200);
  expect((await notify(jwt(payload({ opKey: payment, invId: '900002' })))).status).toBe(200);
  const access = await db.billingAccount.findUniqueOrThrow({ where: { userId: paidUser.id } });
  expect(access.autoRenew).toBe(false);
  expect(access.nextPaymentAt).toBeNull();
  expect((await call('/billing', 'GET', undefined, paidUser.cookie)).data.hosted.status).toBe(
    'ACTIVE',
  );
  expect(await db.firstPayment.count({ where: { userId: paidUser.id } })).toBe(1);
  await classic('900002', paidUser.email);
  expect(
    (await db.billingAccount.findUniqueOrThrow({ where: { userId: paidUser.id } })).accessUntil,
  ).toEqual(access.accessUntil);
});
it('adds consecutive renewal periods and queues full refunds for any charge after withdrawal', async () => {
  const before = await db.billingAccount.findUniqueOrThrow({ where: { userId: paidUser.id } });
  const binding = await db.hostedSubscription.findUniqueOrThrow({ where: { userId: paidUser.id } });
  const originalConsent = await db.billingConsent.update({
    where: { id: binding.consentId! },
    data: { legalVersion: 'historic-terms' },
  });
  states.set('900003', { opKey: randomUUID() });
  await classic('900003', paidUser.email);
  const renewed = await db.billingAccount.findUniqueOrThrow({ where: { userId: paidUser.id } });
  expect(await db.billingOrder.findFirst({ where: { providerInvoiceId: '900003' } })).toMatchObject(
    { legalVersion: 'historic-terms', consentText: originalConsent.text },
  );
  expect(renewed.accessUntil!.getTime() - before.accessUntil!.getTime()).toBe(30 * 86400000);
  expect(await db.firstPayment.count({ where: { userId: paidUser.id } })).toBe(1);
  expect(
    (await call('/billing/renewal/stop', 'POST', { requestId: randomUUID() }, paidUser.cookie))
      .status,
  ).toBe(200);
  expect(
    (await db.hostedSubscription.findUniqueOrThrow({ where: { userId: paidUser.id } })).status,
  ).toBe('STOPPED');
  states.set('900004', { opKey: randomUUID(), paidAt: new Date(Date.now() + 1000) });
  await classic('900004', paidUser.email);
  expect(
    (await db.billingAccount.findUniqueOrThrow({ where: { userId: paidUser.id } })).accessUntil,
  ).toEqual(renewed.accessUntil);
  const order = await db.billingOrder.findFirstOrThrow({
    where: { userId: paidUser.id, providerInvoiceId: '900004' },
  });
  expect(await db.billingRefund.findFirst({ where: { orderId: order.id } })).toMatchObject({
    amount: 49900,
    reason: 'LATE_PAYMENT',
    status: 'REQUESTED',
  });
});
it('allows the subscriber to stop directly without an admin and preserves purchased access', async () => {
  const row = await db.hostedSubscription.findUniqueOrThrow({ where: { userId: paidUser.id } });
  const before = await db.billingAccount.findUniqueOrThrow({ where: { userId: paidUser.id } });
  expect(
    (await call('/billing/renewal/stop', 'POST', { requestId: randomUUID() }, paidUser.cookie))
      .status,
  ).toBe(200);
  expect((await db.hostedSubscription.findUniqueOrThrow({ where: { id: row.id } })).status).toBe(
    'STOPPED',
  );
  expect(
    (await db.billingAccount.findUniqueOrThrow({ where: { userId: paidUser.id } })).accessUntil,
  ).toEqual(before.accessUntil);
  const current = await call('/billing', 'GET', undefined, paidUser.cookie);
  expect(current.data.access).toBe(true);
  expect(current.data.hosted.providerSubscriberId).toBeUndefined();
  const calls = stopTargets.length;
  const requestId = randomUUID();
  await Promise.all([
    call('/billing/renewal/stop', 'POST', { requestId }, paidUser.cookie),
    call('/billing/renewal/stop', 'POST', { requestId }, paidUser.cookie),
  ]);
  expect(stopTargets.length).toBe(calls);
  expect(
    (await call('/admin/billing/subscriptions/' + row.id + '/stopped', 'POST', {}, paidUser.cookie))
      .status,
  ).not.toBe(200);
  states.set('900010', { opKey: randomUUID(), paidAt: new Date(Date.now() + 1000) });
  expect((await classic('900010', paidUser.email)).status).toBe(200);
  expect((await db.hostedSubscription.findUniqueOrThrow({ where: { id: row.id } })).status).toBe(
    'STOP_REQUESTED',
  );
});

it('recovers provider outages and interrupted cancellation commands without admin approval', async () => {
  const cancellation = await import('../../apps/api/src/hosted-cancellation');
  const user = await buyer();
  await verifyBuyer(user);
  await call('/billing/hosted/checkout', 'POST', checkoutInput(), user.cookie);
  stopFailure = 'offline';
  const requestId = randomUUID();
  const failed = await call('/billing/renewal/stop', 'POST', { requestId }, user.cookie);
  expect(failed.status).toBe(200);
  expect(failed.data.hosted.status).toBe('STOP_REQUESTED');
  let row = await db.hostedSubscription.findUniqueOrThrow({ where: { userId: user.id } });
  expect(row).toMatchObject({
    stopAttempts: 1,
    stopError: 'PROVIDER_UNAVAILABLE',
    stoppedAt: null,
  });
  expect(row.providerSubscriberId).toBe(subscribers.get(user.email));
  const count = stopTargets.length;
  await call('/billing/renewal/stop', 'POST', { requestId }, user.cookie);
  expect(stopTargets.length).toBe(count);
  stopFailure = 'invalid';
  await db.hostedSubscription.update({
    where: { id: row.id },
    data: { stopAttemptAt: new Date(0) },
  });
  await cancellation.dispatchHostedStop(user.id);
  row = await db.hostedSubscription.findUniqueOrThrow({ where: { id: row.id } });
  expect(row).toMatchObject({
    status: 'STOP_REQUESTED',
    stopError: 'PROVIDER_STOP_UNCONFIRMED',
    stoppedAt: null,
  });
  await db.hostedSubscription.update({
    where: { id: row.id },
    data: { stopAttemptAt: new Date(0) },
  });
  stopFailure = 'none';
  await Promise.all([cancellation.processHostedStops(), cancellation.dispatchHostedStop(user.id)]);
  row = await db.hostedSubscription.findUniqueOrThrow({ where: { id: row.id } });
  expect(row).toMatchObject({
    status: 'STOPPED',
    stopError: null,
    cancelActorId: null,
    stopAttempts: 3,
  });
  expect(stopTargets.filter((id) => id === row.providerSubscriberId)).toHaveLength(3);
  expect(
    await db.billingNotice.count({ where: { userId: user.id, kind: 'RENEWAL_STOPPED' } }),
  ).toBe(1);
  const calls = stopTargets.length;
  expect((await call('/billing/renewal/stop', 'POST', { requestId: randomUUID() })).status).toBe(
    401,
  );
  expect(
    (
      await call(
        '/billing/renewal/stop',
        'POST',
        { requestId: randomUUID(), subscriberId: row.providerSubscriberId },
        user.cookie,
      )
    ).status,
  ).toBe(400);
  expect(stopTargets.length).toBe(calls);
});

it('keeps recipientless payments in review and only allows audited superadmin matching', async () => {
  const user = await buyer();
  await verifyBuyer(user);
  await call('/billing/hosted/checkout', 'POST', checkoutInput(), user.cookie);
  const owner = await buyer('SUPERADMIN'),
    other = await buyer();
  await db.user.update({ where: { id: other.id }, data: { role: 'ADMIN' } });
  const opKey = randomUUID(),
    invoice = '900005';
  states.set(invoice, { opKey });
  await notify(jwt(payload({ opKey, invId: invoice })));
  const row = await db.robokassaNotification.findFirstOrThrow({ where: { opKey } });
  const endpoint = '/admin/billing/subscriptions/notifications/' + row.id + '/match',
    input = {
      userId: user.id,
      confirmedInProvider: true,
      evidence: 'В Robokassa сверен получатель и номер операции',
    };
  expect((await call(endpoint, 'POST', input, other.cookie)).status).toBe(403);
  expect(
    (await call(endpoint, 'POST', { ...input, confirmedInProvider: false }, owner.cookie)).status,
  ).toBe(400);
  expect((await call(endpoint, 'POST', input, owner.cookie)).status).toBe(200);
  expect((await call(endpoint, 'POST', input, owner.cookie)).status).toBe(200);
  expect(await db.billingOrder.count({ where: { providerPaymentId: opKey } })).toBe(1);
  expect(
    (await db.robokassaNotification.findUniqueOrThrow({ where: { id: row.id } })).actorId,
  ).toBe(owner.id);
});
it('never reopens terminated access for an earlier payment delivered after termination', async () => {
  const user = await buyer();
  await verifyBuyer(user);
  await call('/billing/hosted/checkout', 'POST', checkoutInput(), user.cookie);
  states.set('900006', { opKey: randomUUID() });
  await classic('900006', user.email);
  const earlier = new Date();
  expect(
    (await call('/billing/terminate', 'POST', { requestId: randomUUID() }, user.cookie)).status,
  ).toBe(200);
  states.set('900007', { opKey: randomUUID(), paidAt: earlier });
  await classic('900007', user.email);
  const account = await db.billingAccount.findUniqueOrThrow({ where: { userId: user.id } });
  expect(account.terminatedAt).not.toBeNull();
  const late = await db.billingOrder.findFirstOrThrow({
    where: { userId: user.id, providerInvoiceId: '900007' },
  });
  expect(late.periodEnd).toBeNull();
  expect(await db.billingRefund.findFirst({ where: { orderId: late.id } })).toMatchObject({
    amount: 49900,
  });
});

it('retains a verified payment with the wrong price for review without granting access', async () => {
  const user = await buyer();
  await verifyBuyer(user);
  await call('/billing/hosted/checkout', 'POST', checkoutInput(), user.cookie);
  const opKey = randomUUID();
  states.set('900008', { opKey, amount: '998.000000' });
  expect((await classic('900008', user.email, '185.59.216.65', '998.000000')).status).toBe(200);
  expect(await db.billingOrder.count({ where: { providerPaymentId: opKey } })).toBe(0);
  expect(
    (await db.robokassaNotification.findFirstOrThrow({ where: { opKey } })).resolution,
  ).toContain('сверки');
});
it('recovers a durable verified inbox item after interruption, without applying it twice', async () => {
  const user = await buyer();
  await verifyBuyer(user);
  await call('/billing/hosted/checkout', 'POST', checkoutInput(), user.cookie);
  const opKey = randomUUID();
  states.set('900009', { opKey });
  const row = await db.robokassaNotification.create({
    data: {
      shop: settings.ROBOKASSA_MERCHANT_LOGIN,
      opKey,
      invoiceId: '900009',
      state: 'OK',
      amount: 49900,
      paymentMethod: 'BankCard',
      providerAt: new Date(),
      source: 'RESULTURL',
      recipientEmail: user.email,
      settlementAmount: 49900,
      classicPayload: { verifiedBeforeInterruption: true },
      payload: {},
    },
  });
  const payments = await import('../../apps/api/src/hosted-payments');
  await db.robokassaNotification.createMany({
    data: Array.from({ length: 25 }, (_, i) => ({
      shop: settings.ROBOKASSA_MERCHANT_LOGIN,
      opKey: randomUUID(),
      invoiceId: String(920000 + i),
      state: 'OK',
      amount: 49900,
      paymentMethod: 'BankCard',
      providerAt: new Date(),
      receivedAt: new Date(0),
      source: 'RESULTURL',
      recipientEmail: 'unregistered-' + i + '@test.invalid',
      payload: {},
      classicPayload: { verified: true },
    })),
  });
  await payments.processHostedInbox();
  await payments.processHostedInbox();
  expect((await db.robokassaNotification.findUniqueOrThrow({ where: { id: row.id } })).status).toBe(
    'APPLIED',
  );
  expect(await db.billingOrder.count({ where: { providerPaymentId: opKey } })).toBe(1);
});

it('reopens checkout after an audited owner match without faking a callback or trusting the next invoice', async () => {
  const { refreshHostedHealth } = await import('../../apps/api/src/robokassa');
  enableHosted();
  const shop = 'qa-reconciled';
  settings.ROBOKASSA_MERCHANT_LOGIN = shop;
  try {
    await refreshHostedHealth();
    const owner = await buyer();
    await verifyBuyer(owner);
    expect(
      (await call('/billing/hosted/checkout', 'POST', checkoutInput(), owner.cookie)).status,
    ).toBe(200);
    await db.user.updateMany({ where: { role: 'SUPERADMIN' }, data: { role: 'ADMIN' } });
    await db.user.update({ where: { id: owner.id }, data: { role: 'SUPERADMIN' } });
    const opKey = randomUUID(),
      invId = '930001';
    states.set(invId, { opKey });
    await notify(jwt(payload({ shop, invId, opKey })));
    await refreshHostedHealth();
    expect(availability().hostedCheckoutAvailable).toBe(false);
    const row = await db.robokassaNotification.findFirstOrThrow({ where: { opKey } });
    const endpoint = '/admin/billing/subscriptions/notifications/' + row.id + '/match';
    const input = {
      userId: owner.id,
      confirmedInProvider: true,
      evidence: 'Проверены операция и почта плательщика в магазине',
    };
    expect((await call(endpoint, 'POST', input, owner.cookie)).status).toBe(200);
    expect((await call(endpoint, 'POST', input, owner.cookie)).status).toBe(200);
    expect(availability().hostedCheckoutAvailable).toBe(true);
    expect(await db.robokassaNotification.findUnique({ where: { id: row.id } })).toMatchObject({
      source: 'RESULT2',
      recipientEmail: null,
      classicPayload: null,
      status: 'APPLIED',
      actorId: owner.id,
    });
    expect(await db.billingOrder.count({ where: { providerPaymentId: opKey } })).toBe(1);
    expect(await db.hostedSubscription.findUnique({ where: { userId: owner.id } })).toMatchObject({
      status: 'ACTIVE',
    });
    states.set(invId, { opKey, amount: '1.00' });
    await refreshHostedHealth();
    expect(availability().hostedCheckoutAvailable).toBe(false);
    states.set(invId, { opKey });
    await refreshHostedHealth();
    const student = await buyer();
    await verifyBuyer(student);
    expect(
      (await call('/billing/hosted/checkout', 'POST', checkoutInput(), student.cookie)).status,
    ).toBe(200);
    const nextKey = randomUUID();
    states.set('930002', { opKey: nextKey });
    await notify(jwt(payload({ shop, invId: '930002', opKey: nextKey })));
    await refreshHostedHealth();
    expect(availability().hostedCheckoutAvailable).toBe(false);
    expect(await db.billingOrder.count({ where: { providerPaymentId: nextKey } })).toBe(0);
    expect((await classic('930002', student.email)).status).toBe(200);
    await refreshHostedHealth();
    expect(availability().hostedCheckoutAvailable).toBe(true);
    expect(
      await db.billingOrder.count({ where: { providerPaymentId: nextKey, userId: student.id } }),
    ).toBe(1);
  } finally {
    settings.ROBOKASSA_MERCHANT_LOGIN = 'qa-hosted';
  }
});
