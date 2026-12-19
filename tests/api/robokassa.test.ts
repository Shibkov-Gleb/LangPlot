import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import { randomUUID, createHash, createHmac } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { Server } from 'node:http';
import type { PrismaClient, BillingOrder } from '../../apps/api/node_modules/@prisma/client';
import { LEGAL_VERSION, BILLING_DAY } from '../../packages/shared/src/index';

const schema = 'langplot_robo_' + randomUUID().replaceAll('-', '');
let db: PrismaClient,
  server: Server,
  base = '';
let settings: (typeof import('../../apps/api/src/config'))['config'];
let service: typeof import('../../apps/api/src/robokassa-service');
let billing: typeof import('../../apps/api/src/billing-service');
let Robo: typeof import('../../apps/api/src/robokassa');
const originalFetch = globalThis.fetch;
const states = new Map<number, { status: number; amount?: string }>();
const requests: { url: string; body: string }[] = [];
const refundStates = new Map<string, 'processing' | 'finished' | 'canceled'>();
let refundMode: 'normal' | 'unknown' | 'reject' = 'normal',
  recurringUnknown = false;
const refundAmounts = new Map<string, number>();
const hash = (text: string) => createHash('sha256').update(text).digest('hex');

beforeAll(async () => {
  process.loadEnvFile(path.resolve('.env'));
  const url = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL!);
  url.searchParams.set('schema', schema);
  Object.assign(process.env, {
    DATABASE_URL: url.toString(),
    NODE_ENV: 'test',
    BILLING_MODE: 'robokassa',
    ROBOKASSA_SUBSCRIPTIONS_MODE: 'merchant',
    PAYMENTS_ENABLED: 'true',
    ROBOKASSA_TEST_MODE: 'false',
    ROBOKASSA_FISCAL_READY: 'true',
    ROBOKASSA_RECURRING_ENABLED: 'true',
    ROBOKASSA_HASH: 'SHA256',
    ROBOKASSA_MERCHANT_LOGIN: 'qa-shop',
    ROBOKASSA_PASSWORD1: 'qa-password-1',
    ROBOKASSA_PASSWORD2: 'qa-password-2',
    ROBOKASSA_PASSWORD3: 'qa-password-3',
    ROBOKASSA_TEST_PASSWORD1: 'qa-test-1',
    ROBOKASSA_TEST_PASSWORD2: 'qa-test-2',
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
    if (url.hostname === '127.0.0.1') return originalFetch(input, init);
    if (url.hostname === 'goapi.unisender.ru') {
      requests.push({ url: url.href, body: String(init?.body ?? '') });
      return Response.json({ status: 'success', job_id: randomUUID() });
    }
    if (!['auth.robokassa.ru', 'services.robokassa.ru'].includes(url.hostname))
      throw Error('NETWORK_FORBIDDEN_IN_TEST');
    const body = String(init?.body ?? '');
    requests.push({ url: url.href, body });
    if (url.pathname.endsWith('/OpStateExt')) {
      const id = Number(url.searchParams.get('InvoiceID')),
        state = states.get(id) ?? { status: 5 };
      return new Response(
        `<OperationStateResponse><Result><Code>0</Code></Result><State><Code>${state.status}</Code></State><Info><OutSum>${state.amount ?? '499.000000'}</OutSum><OpKey>op-${id}</OpKey><PaymentMethod><Code>BankCard</Code></PaymentMethod></Info></OperationStateResponse>`,
      );
    }
    if (url.pathname.endsWith('/Recurring')) {
      if (recurringUnknown) throw Error('Lost response');
      return new Response('OK' + new URLSearchParams(body).get('InvoiceID'));
    }
    if (url.pathname.endsWith('/Create')) {
      if (refundMode === 'unknown') throw Error('Lost response');
      if (refundMode === 'reject') return Response.json({ success: false, requestId: null });
      const payload = JSON.parse(Buffer.from(body.split('.')[1]!, 'base64url').toString());
      const id = randomUUID();
      refundStates.set(id, 'processing');
      refundAmounts.set(id, payload.RefundSum ?? 499);
      return Response.json({ success: true, requestId: id });
    }
    if (url.pathname.endsWith('/GetState')) {
      const id = url.searchParams.get('id')!;
      return Response.json({
        requestId: id,
        amount: refundAmounts.get(id) ?? 499,
        label: refundStates.get(id) ?? 'processing',
      });
    }
    throw Error('UNEXPECTED_PROVIDER_REQUEST');
  });
  ({ db } = await import('../../apps/api/src/db'));
  ({ config: settings } = await import('../../apps/api/src/config'));
  service = await import('../../apps/api/src/robokassa-service');
  billing = await import('../../apps/api/src/billing-service');
  Robo = await import('../../apps/api/src/robokassa');
  const { app, finishRoutes } = await import('../../apps/api/src/app');
  const { registerCoreRoutes } = await import('../../apps/api/src/routes');
  registerCoreRoutes();
  finishRoutes();
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((r) => server.on('listening', r));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('No address');
  base = 'http://127.0.0.1:' + address.port + '/api';
}, 90000);
afterAll(async () => {
  if (server) await new Promise<void>((r) => server.close(() => r()));
  if (db) {
    if (!/^langplot_robo_[a-f0-9]+$/.test(schema)) throw Error('Unsafe cleanup');
    await db.$executeRawUnsafe('DROP SCHEMA "' + schema + '" CASCADE');
    await db.$disconnect();
  }
  vi.unstubAllGlobals();
});
async function call(route: string, method = 'GET', data?: unknown, cookie = '') {
  const response = await fetch(base + route, {
    method,
    headers: { 'Content-Type': 'application/json', Origin: settings.WEB_ORIGIN, Cookie: cookie },
    body: data === undefined ? undefined : JSON.stringify(data),
    redirect: 'manual',
  });
  const text = await response.text();
  let result: any;
  try {
    result = JSON.parse(text);
  } catch {
    result = text;
  }
  return { status: response.status, data: result, headers: response.headers };
}
async function account() {
  const r = await call('/session/register', 'POST', {
    name: 'Оплата QA',
    email: randomUUID() + '@test.invalid',
    password: 'Billing!42',
    legalVersion: LEGAL_VERSION,
    termsAccepted: true,
    personalDataConsent: true,
  });
  expect(r.status).toBe(200);
  const id = r.data.user.id as string,
    cookie = r.headers.get('set-cookie')!.split(';')[0]!;
  await db.billingAccount.update({
    where: { userId: id },
    data: { trialEndsAt: new Date(Date.now() - 1), welcomeSeenAt: new Date() },
  });
  return { id, cookie };
}
async function order(u: Awaited<ReturnType<typeof account>>, auto = false) {
  const plan = await billing.currentPlan();
  const r = await call(
    '/billing/checkout',
    'POST',
    {
      requestId: randomUUID(),
      planId: plan.id,
      accepted: true,
      legalVersion: LEGAL_VERSION,
      autoRenew: auto,
      recurringConsent: auto,
      email: 'receipt@test.invalid',
    },
    u.cookie,
  );
  expect(r.status).toBe(200);
  expect(r.data.checkoutUrl).toContain('/pay');
  return db.billingOrder.findUniqueOrThrow({ where: { id: r.data.orderId } });
}
function notification(o: BillingOrder, extra: Record<string, string> = {}) {
  const data = {
    InvId: String(o.invoiceId),
    OutSum: '499.000000',
    Shp_env: o.providerTest ? 'test' : 'live',
    Shp_order: o.id,
    ...extra,
  };
  const SignatureValue = hash(
    [
      data.OutSum,
      data.InvId,
      o.providerTest ? 'qa-test-2' : 'qa-password-2',
      'Shp_env=' + data.Shp_env,
      'Shp_order=' + data.Shp_order,
    ].join(':'),
  ).toUpperCase();
  return { ...data, SignatureValue };
}
async function notify(o: BillingOrder, extra: Record<string, string> = {}) {
  const r = await fetch(base + '/billing/robokassa/notification', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(notification(o, extra)),
  });
  return { status: r.status, text: await r.text() };
}
async function paid(auto = false) {
  const u = await account(),
    o = await order(u, auto);
  states.set(o.invoiceId, { status: 100 });
  expect((await notify(o)).status).toBe(200);
  return { ...u, order: o };
}

it('adds a one-time purchase after the trial exactly once', async () => {
  const u = await account();
  const trialEndsAt = new Date(Date.now() + 4 * 86400000);
  await db.billingAccount.update({ where: { userId: u.id }, data: { trialEndsAt } });
  const o = await order(u);
  states.set(o.invoiceId, { status: 100 });
  expect((await notify(o)).status).toBe(200);
  expect((await notify(o)).status).toBe(200);
  const end = new Date(trialEndsAt.getTime() + 720 * 3600000);
  expect(await db.billingOrder.findUnique({ where: { id: o.id } })).toMatchObject({
    periodStart: trialEndsAt,
    periodEnd: end,
  });
  expect(await db.billingAccount.findUnique({ where: { userId: u.id } })).toMatchObject({
    accessUntil: end,
    trialEndsAt,
    nextPaymentAt: null,
  });
});

it('signs the encoded fiscal receipt, URLs and ordered metadata; uses separate test keys', async () => {
  const u = await account(),
    o = await order(u),
    client = new Robo.RobokassaClient();
  const fields = client.fields(o),
    receipt = encodeURIComponent(JSON.stringify(Robo.receipt(o)));
  expect(fields.Receipt).toBe(receipt);
  expect(JSON.parse(decodeURIComponent(receipt)).items[0]).toMatchObject({
    quantity: 1,
    sum: 499,
    tax: 'none',
    payment_object: 'service',
    payment_method: 'full_payment',
  });
  expect(fields.SignatureValue).toBe(
    hash(
      [
        'qa-shop',
        '499.00',
        o.invoiceId,
        receipt,
        fields.SuccessUrl2,
        'GET',
        fields.FailUrl2,
        'GET',
        'qa-password-1',
        'Shp_env=live',
        'Shp_order=' + o.id,
      ].join(':'),
    ),
  );
  expect(new URLSearchParams(fields).toString()).toContain('Receipt=%257B');
  expect(client.fields({ ...o, providerTest: true }).SignatureValue).not.toBe(
    fields.SignatureValue,
  );
});
it('checks decimal amounts exactly, including the six decimal provider format', () => {
  expect(Robo.amountInKopeks('499.000000')).toBe(49900);
  expect(Robo.amountInKopeks('0.010000')).toBe(1);
  for (const value of ['499.000001', '1e3', '-1', '0', '499,00', 'Infinity'])
    expect(() => Robo.amountInKopeks(value)).toThrow();
});
it('rejects forged signatures, metadata, amounts, arrays and invoice overflow', async () => {
  const u = await account(),
    o = await order(u),
    client = new Robo.RobokassaClient();
  for (const change of [
    { SignatureValue: '0'.repeat(64) },
    { Shp_order: randomUUID() },
    { Shp_env: 'test' },
    { Shp_untrusted: '1' },
    { OutSum: '498.00' },
    { OutSum: ['499.00'] },
  ])
    expect(() => client.verify({ ...notification(o), ...change }, o)).toThrow();
  expect(
    (await call('/billing/robokassa/notification', 'POST', { InvId: '9999999999' })).status,
  ).toBe(400);
});
it('requires ownership for checkout and never grants access from browser returns or simulate', async () => {
  const u = await account(),
    other = await account(),
    o = await order(u);
  expect(
    (await call('/billing/orders/' + o.id + '/pay', 'GET', undefined, other.cookie)).status,
  ).toBe(404);
  const page = await call('/billing/orders/' + o.id + '/pay', 'GET', undefined, u.cookie);
  expect(page.status).toBe(200);
  expect(page.data).toContain('auth.robokassa.ru');
  expect(page.headers.get('content-security-policy')).toContain(
    'form-action https://auth.robokassa.ru',
  );
  expect(page.data).not.toContain('qa-password');
  settings.BILLING_MODE = 'stub';
  expect((await call('/billing/orders/' + o.id + '/pay', 'GET', undefined, u.cookie)).status).toBe(
    503,
  );
  settings.BILLING_MODE = 'robokassa';
  expect((await call('/billing/robokassa/success')).status).toBe(303);
  expect(
    (await call('/billing/orders/' + o.id + '/simulate', 'POST', { outcome: 'success' }, u.cookie))
      .status,
  ).toBe(503);
  expect((await db.billingOrder.findUniqueOrThrow({ where: { id: o.id } })).paidAt).toBeNull();
});
it('waits for the provider state and settles duplicate concurrent callbacks once', async () => {
  const u = await account(),
    o = await order(u);
  expect((await notify(o)).status).toBe(503);
  states.set(o.invoiceId, { status: 100, amount: '498.00' });
  expect((await notify(o)).status).toBe(503);
  states.set(o.invoiceId, { status: 100 });
  const result = await Promise.all([notify(o), notify(o)]);
  expect(result).toEqual([
    { status: 200, text: 'OK' + o.invoiceId },
    { status: 200, text: 'OK' + o.invoiceId },
  ]);
  const saved = await db.billingOrder.findUniqueOrThrow({ where: { id: o.id } });
  expect(saved.periodEnd!.getTime() - saved.periodStart!.getTime()).toBe(720 * 3600000);
  expect(saved.receiptStatus).toBe('SUBMITTED');
  expect(await db.firstPayment.count({ where: { userId: u.id } })).toBe(1);
  expect(await db.billingNotice.count({ where: { userId: u.id, kind: 'PAYMENT' } })).toBe(1);
  expect((await call('/billing', 'GET', undefined, u.cookie)).data.state).toBe('ACTIVE');
});
it('isolates sandbox payments and excludes them from first-payment analytics', async () => {
  settings.ROBOKASSA_TEST_MODE = 'true';
  const u = await account(),
    o = await order(u);
  expect(o.providerTest).toBe(true);
  expect((await notify(o)).status).toBe(200);
  expect(await db.firstPayment.count({ where: { userId: u.id } })).toBe(0);
  expect((await db.billingOrder.findUniqueOrThrow({ where: { id: o.id } })).receiptStatus).toBe(
    'TEST',
  );
  settings.ROBOKASSA_TEST_MODE = 'false';
});
it('queues a full refund for a superseded order without granting a second period', async () => {
  const u = await account(),
    old = await order(u);
  await order(u);
  states.set(old.invoiceId, { status: 100 });
  expect((await notify(old)).status).toBe(200);
  expect(
    (await db.billingAccount.findUniqueOrThrow({ where: { userId: u.id } })).accessUntil,
  ).toBeNull();
  const refund = await db.billingRefund.findFirstOrThrow({ where: { orderId: old.id } });
  expect(refund).toMatchObject({ amount: 49900, reason: 'LATE_PAYMENT', status: 'REQUESTED' });
  expect(refund.approvedAt).not.toBeNull();
});
it('creates one recurring request, waits for confirmation, and retains the original authorization across renewals', async () => {
  const u = await paid(true),
    first = await db.billingAccount.findUniqueOrThrow({ where: { userId: u.id } }),
    card = first.cardId;
  const end = new Date(Date.now() - 1000);
  await db.billingAccount.update({
    where: { userId: u.id },
    data: { accessUntil: end, nextPaymentAt: end },
  });
  await service.processRealBilling();
  await service.processRealBilling();
  const child = await db.billingOrder.findFirstOrThrow({
    where: { userId: u.id, kind: 'RENEWAL' },
  });
  expect(child.status).toBe('PENDING');
  expect(await db.billingOrder.count({ where: { userId: u.id, kind: 'RENEWAL' } })).toBe(1);
  const dispatch = requests.filter(
    (r) =>
      r.url.endsWith('/Recurring') &&
      new URLSearchParams(r.body).get('InvoiceID') === String(child.invoiceId),
  );
  expect(dispatch).toHaveLength(1);
  const fields = new URLSearchParams(dispatch[0]!.body);
  expect(fields.get('PreviousInvoiceID')).toBe(String(u.order.invoiceId));
  for (const name of ['InvId', 'Recurring', 'ExpirationDate', 'IncCurrLabel'])
    expect(fields.has(name)).toBe(false);
  states.set(child.invoiceId, { status: 100 });
  expect((await notify(child)).status).toBe(200);
  expect((await db.billingAccount.findUniqueOrThrow({ where: { userId: u.id } })).cardId).toBe(
    card,
  );
  const next = new Date(Date.now() - 500);
  await db.billingAccount.update({
    where: { userId: u.id },
    data: { accessUntil: next, nextPaymentAt: next },
  });
  await service.processRealBilling();
  expect(await db.billingOrder.count({ where: { userId: u.id, kind: 'RENEWAL' } })).toBe(2);
  await billing.stopRenewal(u.id, randomUUID());
});
it('never blindly resends a recurring request after a lost response', async () => {
  const u = await paid(true),
    end = new Date(Date.now() - 1000);
  await db.billingAccount.update({
    where: { userId: u.id },
    data: { accessUntil: end, nextPaymentAt: end },
  });
  recurringUnknown = true;
  await service.processRealBilling();
  recurringUnknown = false;
  await service.processRealBilling();
  const child = await db.billingOrder.findFirstOrThrow({
    where: { userId: u.id, kind: 'RENEWAL' },
  });
  expect(child.dispatchState).toBe('UNKNOWN');
  expect(child.status).toBe('PENDING');
  expect(
    requests.filter(
      (r) =>
        r.url.endsWith('/Recurring') &&
        new URLSearchParams(r.body).get('InvoiceID') === String(child.invoiceId),
    ),
  ).toHaveLength(1);
  await billing.stopRenewal(u.id, randomUUID());
});
it('creates a prorated refund once, signs JWT and confirms only a finished provider refund', async () => {
  const u = await paid(),
    now = new Date(),
    end = new Date(now.getTime() + 15 * BILLING_DAY),
    start = new Date(now.getTime() - 15 * BILLING_DAY);
  await db.billingOrder.update({
    where: { id: u.order.id },
    data: { periodStart: start, periodEnd: end },
  });
  await db.billingAccount.update({ where: { userId: u.id }, data: { accessUntil: end } });
  const requestId = randomUUID();
  await billing.terminateNow(u.id, requestId, now);
  await billing.terminateNow(u.id, requestId, now);
  const refund = await db.billingRefund.findFirstOrThrow({ where: { userId: u.id } });
  expect(refund.amount).toBe(24950);
  expect(await db.billingRefund.count({ where: { userId: u.id } })).toBe(1);
  await service.processRealBilling();
  const sent = await db.billingRefund.findUniqueOrThrow({ where: { id: refund.id } });
  expect(sent.status).toBe('PROCESSING');
  expect(sent.providerRequestId).not.toBeNull();
  const jwt = requests
    .filter((r) => r.url.endsWith('/Create'))
    .map((r) => r.body)
    .find(
      (token) =>
        JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString()).OpKey ===
        'op-' + u.order.invoiceId,
    )!;
  const [header, payload, signature] = jwt.split('.');
  expect(signature).toBe(
    createHmac('sha256', 'qa-password-3')
      .update(header + '.' + payload)
      .digest('base64url'),
  );
  const decoded = JSON.parse(Buffer.from(payload!, 'base64url').toString());
  expect(decoded.RefundSum).toBe(249.5);
  expect(decoded.InvoiceItems[0]).toMatchObject({
    Quantity: 1,
    Cost: 249.5,
    Tax: 'none',
    PaymentObject: 'service',
  });
  refundStates.set(sent.providerRequestId!, 'finished');
  await service.processRealBilling();
  expect((await db.billingRefund.findUniqueOrThrow({ where: { id: refund.id } })).status).toBe(
    'SUCCEEDED',
  );
});
it('requires manual reconciliation of an ambiguous refund and rejects ordinary-admin reconciliation', async () => {
  const u = await paid();
  await billing.terminateNow(u.id, randomUUID());
  refundMode = 'unknown';
  await service.processRealBilling();
  refundMode = 'normal';
  const row = await db.billingRefund.findFirstOrThrow({ where: { userId: u.id } });
  expect(row.status).toBe('UNKNOWN');
  const attempts = requests.filter((r) => r.url.endsWith('/Create')).length;
  await service.processRealBilling();
  expect(requests.filter((r) => r.url.endsWith('/Create'))).toHaveLength(attempts);
  await db.user.update({ where: { id: u.id }, data: { role: 'ADMIN' } });
  expect(
    (
      await call(
        '/admin/billing/refunds/' + row.id + '/reconcile',
        'POST',
        { providerRequestId: randomUUID(), confirmedInDashboard: true },
        u.cookie,
      )
    ).status,
  ).toBe(403);
  const providerRequestId = randomUUID();
  refundAmounts.set(providerRequestId, row.amount / 100);
  refundStates.set(providerRequestId, 'finished');
  await db.user.update({ where: { id: u.id }, data: { role: 'SUPERADMIN' } });
  expect(
    (
      await call(
        '/admin/billing/refunds/' + row.id + '/reconcile',
        'POST',
        { providerRequestId, confirmedInDashboard: true },
        u.cookie,
      )
    ).status,
  ).toBe(200);
  expect((await db.billingRefund.findUniqueOrThrow({ where: { id: row.id } })).status).toBe(
    'SUCCEEDED',
  );
});
it('disables new payments without disabling cancellations of existing real subscriptions', async () => {
  const u = await paid();
  settings.BILLING_MODE = 'disabled';
  expect(
    (
      await call(
        '/billing/checkout',
        'POST',
        {
          requestId: randomUUID(),
          planId: (await billing.currentPlan()).id,
          legalVersion: LEGAL_VERSION,
          accepted: true,
          autoRenew: false,
          recurringConsent: false,
          email: 'qa@test.invalid',
        },
        u.cookie,
      )
    ).status,
  ).toBe(503);
  await billing.terminateNow(u.id, randomUUID());
  expect((await db.billingRefund.findFirstOrThrow({ where: { userId: u.id } })).status).toBe(
    'REQUESTED',
  );
  settings.BILLING_MODE = 'robokassa';
});

it('omits RefundSum for a full refund and allows retry only after a confirmed provider cancellation', async () => {
  const u = await paid();
  await billing.requestRefund(u.id, {
    requestId: randomUUID(),
    orderId: u.order.id,
    reason: 'duplicate',
    comment: 'Оплата повторилась',
  });
  const refund = await db.billingRefund.findFirstOrThrow({ where: { userId: u.id } });
  await billing.processRefund(refund.id, u.id, 'approve', 'Полный возврат');
  await service.processRealBilling();
  let row = await db.billingRefund.findUniqueOrThrow({ where: { id: refund.id } });
  const payloads = () =>
    requests
      .filter((r) => r.url.endsWith('/Create'))
      .map((r) => JSON.parse(Buffer.from(r.body.split('.')[1]!, 'base64url').toString()))
      .filter((p) => p.OpKey === 'op-' + u.order.invoiceId);
  expect(payloads()).toHaveLength(1);
  expect(payloads()[0]).not.toHaveProperty('RefundSum');
  refundStates.set(row.providerRequestId!, 'canceled');
  await service.processRealBilling();
  row = await db.billingRefund.findUniqueOrThrow({ where: { id: refund.id } });
  expect(row.status).toBe('FAILED');
  expect(row.providerRequestId).toBeNull();
  await billing.processRefund(row.id, u.id, 'approve', 'Повтор после подтверждённого отказа');
  await service.processRealBilling();
  expect(payloads()).toHaveLength(2);
});

it('delivers a service confirmation through the configured mail provider only once', async () => {
  await db.billingNotice.updateMany({ data: { mailStatus: 'NONE' } });
  const u = await paid(),
    notice = await db.billingNotice.findFirstOrThrow({ where: { userId: u.id, kind: 'PAYMENT' } });
  const before = requests.filter((r) => r.url.includes('unisender')).length;
  settings.MAIL_PROVIDER = 'unisender-go';
  settings.UNISENDER_GO_API_KEY = 'qa-mail-key';
  settings.MAIL_FROM_EMAIL = 'notifications@langplot.ru';
  settings.BILLING_EMAIL_ENABLED = 'true';
  try {
    await service.processRealBilling();
    await service.processRealBilling();
    expect(
      (await db.billingNotice.findUniqueOrThrow({ where: { id: notice.id } })).mailStatus,
    ).toBe('SENT');
    const sent = requests.filter((r) => r.url.includes('unisender')).slice(before);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.body).toContain(notice.id);
    expect(sent[0]!.body).toContain('receipt@test.invalid');
  } finally {
    settings.MAIL_PROVIDER = 'none';
  }
});
