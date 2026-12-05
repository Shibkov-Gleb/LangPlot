import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import { randomUUID, createSign } from 'node:crypto';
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
    (await call(route + '/' + first.rows[0].id + '/payload', 'GET', undefined, cookie)).data.header
      .type,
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
