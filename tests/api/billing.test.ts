import { beforeAll, afterAll, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { Server } from 'node:http';
import type { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { LEGAL_VERSION, BILLING_DAY, RegisterInput } from '../../packages/shared/src/index';
const registrationConsents =
  'legalVersion' in RegisterInput.shape
    ? { legalVersion: LEGAL_VERSION, termsAccepted: true, personalDataConsent: true }
    : {};
let db: PrismaClient,
  server: Server,
  base = '';
let service: typeof import('../../apps/api/src/billing-service');
const schema = 'langplot_billing_' + randomUUID().replaceAll('-', '');
async function call(route: string, method = 'GET', data?: unknown, cookie = '') {
  const response = await fetch(base + route, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:3000',
      Cookie: cookie,
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const raw = Buffer.from(await response.arrayBuffer());
  let payload: any;
  try {
    payload = JSON.parse(raw.toString());
  } catch {
    payload = raw.toString();
  }
  return { status: response.status, data: payload, headers: response.headers, raw };
}
beforeAll(async () => {
  process.loadEnvFile(path.resolve('.env'));
  const url = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL!);
  url.searchParams.set('schema', schema);
  process.env.DATABASE_URL = url.toString();
  process.env.NODE_ENV = 'test';
  process.env.BILLING_MODE = 'stub';
  process.env.ROBOKASSA_PASSWORD2 = '';
  process.env.ROBOKASSA_TEST_PASSWORD2 = '';
  process.env.CHAT_PROVIDER = 'local';
  process.env.LOCAL_DEMO_MODE = 'true';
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
  ({ db } = await import('../../apps/api/src/db'));
  service = await import('../../apps/api/src/billing-service');
  const { app, finishRoutes } = await import('../../apps/api/src/app');
  const { registerCoreRoutes } = await import('../../apps/api/src/routes');
  registerCoreRoutes();
  finishRoutes();
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((r) => server.on('listening', r));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('No test address');
  base = 'http://127.0.0.1:' + address.port + '/api';
}, 90000);
afterAll(async () => {
  if (server) await new Promise<void>((r) => server.close(() => r()));
  if (db) {
    if (!/^langplot_billing_[a-f0-9]+$/.test(schema)) throw Error('Unsafe schema');
    await db.$executeRawUnsafe('DROP SCHEMA "' + schema + '" CASCADE');
    await db.$disconnect();
  }
});
async function account() {
  const r = await call('/session/register', 'POST', {
    ...registrationConsents,
    name: 'Подписка QA',
    email: randomUUID() + '@api.invalid',
    password: 'Billing!42',
  });
  expect(r.status).toBe(200);
  return { id: r.data.user.id as string, cookie: r.headers.get('set-cookie')!.split(';')[0]! };
}
async function expired() {
  const u = await account();
  await db.billingAccount.update({
    where: { userId: u.id },
    data: { trialEndsAt: new Date(Date.now() - 1) },
  });
  return u;
}
async function card(u: { cookie: string }) {
  const r = await call(
    '/billing/card',
    'POST',
    { requestId: randomUUID(), accepted: true, legalVersion: LEGAL_VERSION },
    u.cookie,
  );
  expect(r.status).toBe(200);
  return r;
}
async function buy(u: { cookie: string }, auto = false) {
  const plan = (await call('/billing', 'GET', undefined, u.cookie)).data.plan;
  const input = {
    requestId: randomUUID(),
    planId: plan.id,
    legalVersion: LEGAL_VERSION,
    accepted: true,
    autoRenew: auto,
    recurringConsent: auto,
    email: 'receipt@api.invalid',
  };
  const created = await call('/billing/checkout', 'POST', input, u.cookie);
  expect(created.status).toBe(200);
  return { id: created.data.orderId as string, input };
}
async function paid(auto = false) {
  const u = await expired();
  if (auto) await card(u);
  const o = await buy(u, auto);
  expect(
    (await call('/billing/orders/' + o.id + '/simulate', 'POST', { outcome: 'success' }, u.cookie))
      .status,
  ).toBe(200);
  return { ...u, order: o.id };
}
it('starts exactly 168 hours at registration, needs no card, and records the onboarding once', async () => {
  const u = await account();
  const state = (await call('/billing', 'GET', undefined, u.cookie)).data;
  expect(state).toMatchObject({
    state: 'TRIAL',
    access: true,
    card: null,
    autoRenew: false,
    welcomeSeen: false,
    mode: 'stub',
  });
  expect(Date.parse(state.trialEndsAt) - Date.parse(state.trialStartedAt)).toBe(168 * 3600000);
  const row = await db.user.findUniqueOrThrow({ where: { id: u.id } });
  expect(Date.parse(state.trialStartedAt)).toBe(row.createdAt.getTime());
  const early = await call(
    '/billing/checkout',
    'POST',
    {
      requestId: randomUUID(),
      planId: state.plan.id,
      legalVersion: LEGAL_VERSION,
      accepted: true,
      autoRenew: false,
      recurringConsent: false,
      email: 'a@api.invalid',
    },
    u.cookie,
  );
  expect(early.status).toBe(200);
  expect((await call('/billing', 'GET', undefined, u.cookie)).data.state).toBe('TRIAL');
  expect((await card(u)).data.autoRenew).toBe(false);
  expect((await call('/billing/welcome', 'POST', {}, u.cookie)).data.welcomeSeen).toBe(true);
  expect((await call('/billing', 'GET', undefined, u.cookie)).data.welcomeSeen).toBe(true);
  expect(
    (
      await call(
        '/billing/card',
        'POST',
        {
          requestId: randomUUID(),
          accepted: true,
          legalVersion: LEGAL_VERSION,
          pan: '4111111111111111',
        },
        u.cookie,
      )
    ).status,
  ).toBe(400);
  expect((await call('/subscription/test', 'POST', {}, u.cookie)).status).toBe(410);
});
it('preserves all free days on prepayment and returns the full price if cancelled during the trial', async () => {
  const u = await account();
  await card(u);
  const order = await buy(u, true);
  const result = await call(
    '/billing/orders/' + order.id + '/simulate',
    'POST',
    { outcome: 'success' },
    u.cookie,
  );
  expect(result.status).toBe(200);
  const { trialEndsAt, accessUntil, nextPaymentAt, orders } = result.data;
  expect(orders[0].start).toBe(trialEndsAt);
  expect(Date.parse(accessUntil) - Date.parse(trialEndsAt)).toBe(30 * BILLING_DAY);
  expect(nextPaymentAt).toBe(accessUntil);
  const cancel = randomUUID();
  await service.terminateNow(u.id, cancel);
  await service.terminateNow(u.id, cancel);
  const after = (await call('/billing', 'GET', undefined, u.cookie)).data;
  expect(after).toMatchObject({
    state: 'TRIAL',
    access: true,
    trialEndsAt,
    accessUntil: null,
    autoRenew: false,
    nextPaymentAt: null,
  });
  expect(after.refunds).toHaveLength(1);
  expect(after.refunds[0].amount).toBe(49900);
});
it('enforces expiration server-side while profile and support remain accessible', async () => {
  const u = await expired();
  expect((await call('/billing', 'GET', undefined, u.cookie)).data.access).toBe(false);
  expect((await call('/lessons/last-row/plays', 'POST', {}, u.cookie)).status).toBe(402);
  expect((await call('/materials', 'GET', undefined, u.cookie)).status).toBe(402);
  expect((await call('/profile', 'GET', undefined, u.cookie)).status).toBe(200);
  const guest = await call('/guest/start', 'POST', {});
  expect(guest.status).toBe(200);
  const cookie = guest.headers
    .getSetCookie()
    .find((value) => /^langplot_session(?:_first_scene)?=/.test(value))!
    .split(';')[0]!;
  expect((await call('/lessons/last-row/plays', 'POST', {}, cookie)).status).toBe(200);
  expect(
    await db.billingAccount.count({
      where: {
        userId: (
          await db.user.findFirstOrThrow({ where: { demoKey: { startsWith: 'guest-lesson:' } } })
        ).id,
      },
    }),
  ).toBe(0);
});
it('settles a mock purchase exactly once, refuses foreign orders and never records a real payment', async () => {
  const u = await expired(),
    o = await buy(u);
  const replay = await call('/billing/checkout', 'POST', o.input, u.cookie);
  expect(replay.data.orderId).toBe(o.id);
  const foreign = await account();
  expect(
    (
      await call(
        '/billing/orders/' + o.id + '/simulate',
        'POST',
        { outcome: 'success' },
        foreign.cookie,
      )
    ).status,
  ).toBe(404);
  const [a, b] = await Promise.all([
    call('/billing/orders/' + o.id + '/simulate', 'POST', { outcome: 'success' }, u.cookie),
    call('/billing/orders/' + o.id + '/simulate', 'POST', { outcome: 'success' }, u.cookie),
  ]);
  expect(a.status).toBe(200);
  expect(b.status).toBe(200);
  const row = await db.billingOrder.findUniqueOrThrow({ where: { id: o.id } });
  expect(row.periodEnd!.getTime() - row.periodStart!.getTime()).toBe(720 * 3600000);
  expect(a.data).toMatchObject({ state: 'ACTIVE', autoRenew: false, nextPaymentAt: null });
  expect(await db.billingOrder.count({ where: { userId: u.id } })).toBe(1);
  expect(await db.firstPayment.count({ where: { userId: u.id } })).toBe(0);
  expect(
    (await call('/billing/robokassa/notification', 'POST', { orderId: o.id }, u.cookie)).status,
  ).toBe(503);
});
it('keeps failure and stale checkout from granting access, and requires separate recurring consent', async () => {
  const u = await expired();
  const o = await buy(u);
  expect(
    (await call('/billing/orders/' + o.id + '/simulate', 'POST', { outcome: 'failure' }, u.cookie))
      .data.access,
  ).toBe(false);
  const next = await buy(u);
  await card(u);
  expect(
    (
      await call(
        '/billing/orders/' + next.id + '/simulate',
        'POST',
        { outcome: 'success' },
        u.cookie,
      )
    ).data.access,
  ).toBe(false);
  const input = {
    ...next.input,
    requestId: randomUUID(),
    autoRenew: true,
    recurringConsent: false,
  };
  expect((await call('/billing/checkout', 'POST', input, u.cookie)).status).toBe(400);
});
it('renews once under concurrent workers and stops when authorization or price changes', async () => {
  const u = await paid(true),
    now = new Date();
  await db.billingAccount.update({
    where: { userId: u.id },
    data: { accessUntil: now, nextPaymentAt: now },
  });
  await Promise.all([service.processBillingDue(now), service.processBillingDue(now)]);
  expect(await db.billingOrder.count({ where: { userId: u.id, kind: 'RENEWAL' } })).toBe(1);
  const state = await db.billingAccount.findUniqueOrThrow({ where: { userId: u.id } });
  expect(state.accessUntil!.getTime()).toBe(now.getTime() + 720 * 3600000);
  const order = await db.billingOrder.findUniqueOrThrow({ where: { id: u.order } });
  expect(state.consentId).toBe(order.requestId);
  await db.billingOrder.update({ where: { id: u.order }, data: { amount: 49800 } });
  await db.billingAccount.update({
    where: { userId: u.id },
    data: { accessUntil: now, nextPaymentAt: now },
  });
  await service.processBillingDue(now);
  expect((await db.billingAccount.findUniqueOrThrow({ where: { userId: u.id } })).autoRenew).toBe(
    false,
  );
  expect(await db.billingOrder.count({ where: { userId: u.id, kind: 'RENEWAL' } })).toBe(1);
});
it('cancels future renewals and revokes saved credentials immediately without shortening a paid period', async () => {
  const u = await paid(true);
  const until = (await call('/billing', 'GET', undefined, u.cookie)).data.accessUntil;
  const stop = await call('/billing/renewal/stop', 'POST', { requestId: randomUUID() }, u.cookie);
  expect(stop.data).toMatchObject({ autoRenew: false, accessUntil: until, state: 'ACTIVE' });
  const revoke = await call('/billing/card/revoke', 'POST', { requestId: randomUUID() }, u.cookie);
  expect(revoke.data).toMatchObject({ card: null, autoRenew: false, accessUntil: until });
  const cards = await db.billingCard.findMany({ where: { userId: u.id } });
  expect(cards.every((c) => c.revokedAt)).toBe(true);
  await service.processBillingDue(new Date(Date.now() + 40 * BILLING_DAY));
  expect(await db.billingOrder.count({ where: { userId: u.id, kind: 'RENEWAL' } })).toBe(0);
});
it('terminates immediately and returns precisely the unconsumed time without a second refund', async () => {
  const u = await paid();
  const now = new Date();
  await db.billingOrder.update({
    where: { id: u.order },
    data: {
      periodStart: new Date(now.getTime() - 10 * BILLING_DAY),
      periodEnd: new Date(now.getTime() + 20 * BILLING_DAY),
    },
  });
  await db.billingAccount.update({
    where: { userId: u.id },
    data: { accessUntil: new Date(now.getTime() + 20 * BILLING_DAY) },
  });
  const id = randomUUID();
  await service.terminateNow(u.id, id, now);
  await service.terminateNow(u.id, id, now);
  const state = (await call('/billing', 'GET', undefined, u.cookie)).data;
  expect(state).toMatchObject({ state: 'TERMINATED', access: false, autoRenew: false });
  expect(state.refunds).toHaveLength(1);
  expect(state.refunds[0]).toMatchObject({ amount: 33267, status: 'SUCCEEDED' });
});
it('preserves earlier free accounts and protects admin exports and refund processing', async () => {
  const old = await db.user.create({
    data: {
      email: 'legacy@api.invalid',
      passwordHash: 'fixture',
      name: 'Legacy',
      createdAt: new Date('2020-01-01'),
    },
  });
  expect((await service.subscriptionSnapshot(old)).state).toBe('LEGACY');
  const u = await paid();
  const refund = await call(
    '/billing/refunds',
    'POST',
    {
      requestId: randomUUID(),
      orderId: u.order,
      reason: 'duplicate',
      comment: 'Повторная тестовая оплата.',
    },
    u.cookie,
  );
  expect(refund.status).toBe(200);
  expect(refund.data.refunds[0].status).toBe('REQUESTED');
  expect((await call('/admin/billing', 'GET', undefined, u.cookie)).status).toBe(403);
  await db.user.update({ where: { id: u.id }, data: { role: 'ADMIN' } });
  expect(
    (
      await call(
        '/admin/billing/refunds/' + refund.data.refunds[0].id,
        'POST',
        { decision: 'reject' },
        u.cookie,
      )
    ).status,
  ).toBe(400);
  const exported = await call('/admin/billing/export?status=SUCCEEDED', 'GET', undefined, u.cookie);
  expect(exported.status).toBe(200);
  expect(exported.raw.subarray(0, 3).toString('hex')).toBe('efbbbf');
  expect(exported.data).not.toContain('receipt@api.invalid');
  expect(
    (
      await call(
        '/admin/billing/refunds/' + refund.data.refunds[0].id,
        'POST',
        { decision: 'approve' },
        u.cookie,
      )
    ).status,
  ).toBe(200);
  expect((await call('/billing', 'GET', undefined, u.cookie)).data.refunds[0].status).toBe(
    'SUCCEEDED',
  );
});

it('starts the trial at guest registration, retaining the guest account identity', async () => {
  const started = await call('/guest/start', 'POST', {});
  const cookie = started.headers
    .getSetCookie()
    .find((value) => /^langplot_session(?:_first_scene)?=/.test(value))!
    .split(';')[0]!;
  const guest = await db.user.findFirstOrThrow({
    where: { demoKey: { startsWith: 'guest-lesson:' } },
    orderBy: { createdAt: 'desc' },
  });
  await db.user.update({
    where: { id: guest.id },
    data: { createdAt: new Date(Date.now() - 20 * BILLING_DAY) },
  });
  const before = Date.now();
  const registered = await call(
    '/session/register',
    'POST',
    {
      ...registrationConsents,
      name: 'Гость QA',
      email: randomUUID() + '@api.invalid',
      password: 'Billing!42',
    },
    cookie,
  );
  expect(registered.status).toBe(200);
  expect(registered.data.user.id).toBe(guest.id);
  const account = await db.billingAccount.findUniqueOrThrow({ where: { userId: guest.id } });
  expect(account.legacyFree).toBe(false);
  expect(account.trialStartedAt!.getTime()).toBeGreaterThanOrEqual(before);
  expect(account.trialEndsAt!.getTime() - account.trialStartedAt!.getTime()).toBe(7 * BILLING_DAY);
});

it('can disable new checkout without disabling cancellation or access to purchased time', async () => {
  const u = await paid(true);
  const { config } = await import('../../apps/api/src/config');
  const previous = config.BILLING_MODE;
  config.BILLING_MODE = 'disabled';
  try {
    expect((await call('/billing', 'GET', undefined, u.cookie)).data).toMatchObject({
      mode: 'disabled',
      state: 'ACTIVE',
      access: true,
    });
    expect(
      (
        await call(
          '/billing/card',
          'POST',
          {
            requestId: randomUUID(),
            accepted: true,
            legalVersion: LEGAL_VERSION,
          },
          u.cookie,
        )
      ).status,
    ).toBe(503);
    expect(
      (
        await call(
          '/billing/orders/' + u.order + '/simulate',
          'POST',
          {
            outcome: 'success',
          },
          u.cookie,
        )
      ).status,
    ).toBe(503);
    expect(
      (
        await call(
          '/billing/renewal/stop',
          'POST',
          {
            requestId: randomUUID(),
          },
          u.cookie,
        )
      ).data,
    ).toMatchObject({ access: true, autoRenew: false });
  } finally {
    config.BILLING_MODE = previous;
  }
});

it('ends access after a failed renewal without opening another period or keeping retries enabled', async () => {
  const u = await paid(true),
    now = new Date();
  await db.billingAccount.update({
    where: { userId: u.id },
    data: { accessUntil: now, nextPaymentAt: now },
  });
  const { StubBillingGateway } = await import('../../apps/api/src/billing-provider');
  const provider = new StubBillingGateway();
  provider.recurring = async () => {
    throw Error('SIMULATED_DECLINE');
  };
  await service.processBillingDue(now, provider);
  const state = (await call('/billing', 'GET', undefined, u.cookie)).data;
  expect(state).toMatchObject({
    state: 'EXPIRED',
    access: false,
    autoRenew: false,
    nextPaymentAt: null,
  });
  expect(
    await db.billingOrder.count({ where: { userId: u.id, kind: 'RENEWAL', status: 'FAILED' } }),
  ).toBe(1);
  await service.processBillingDue(now, provider);
  expect(await db.billingOrder.count({ where: { userId: u.id, kind: 'RENEWAL' } })).toBe(1);
});

it('lets both staff roles grant fixed days once, records CRM history, and never creates a payment', async () => {
  const actor = await account(),
    u = await expired(),
    input = { requestId: randomUUID(), days: 17, reason: 'Компенсация за технический сбой' };
  expect((await call('/admin/users/' + u.id + '/access', 'POST', input, u.cookie)).status).toBe(
    403,
  );
  expect((await call('/admin/users/' + u.id + '/billing', 'GET', undefined, u.cookie)).status).toBe(
    403,
  );
  await db.user.update({ where: { id: actor.id }, data: { role: 'ADMIN' } });
  const first = await call('/admin/users/' + u.id + '/access', 'POST', input, actor.cookie);
  expect(first.status).toBe(200);
  expect(first.data.state).toBe('ACTIVE');
  expect(first.data.autoRenew).toBe(false);
  const before = first.data.accessUntil;
  const replay = await call('/admin/users/' + u.id + '/access', 'POST', input, actor.cookie);
  expect(replay.status).toBe(200);
  expect(replay.data.accessUntil).toBe(before);
  expect(await db.billingGrant.count({ where: { userId: u.id } })).toBe(1);
  expect(await db.crmEvent.count({ where: { userId: u.id, authorId: actor.id } })).toBe(1);
  expect((await call('/billing', 'GET', undefined, u.cookie)).data.grants[0]).toMatchObject({
    reason: '',
    actorName: 'Команда LangPlot',
  });
  expect(
    (await call('/admin/users/' + u.id + '/billing', 'GET', undefined, actor.cookie)).data.grants[0]
      .reason,
  ).toBe(input.reason);
  expect(await db.billingOrder.count({ where: { userId: u.id } })).toBe(0);
  expect(await db.firstPayment.count({ where: { userId: u.id } })).toBe(0);
  expect(
    (await call('/admin/users/' + u.id + '/access', 'POST', { ...input, days: 2 }, actor.cookie))
      .status,
  ).toBe(409);
  expect(
    (
      await call(
        '/admin/users/' + u.id + '/access',
        'POST',
        { ...input, requestId: randomUUID(), days: 0 },
        actor.cookie,
      )
    ).status,
  ).toBe(400);
  await db.user.update({ where: { id: actor.id }, data: { role: 'SUPERADMIN' } });
  const extra = await call(
    '/admin/users/' + u.id + '/access',
    'POST',
    { ...input, requestId: randomUUID(), days: 3 },
    actor.cookie,
  );
  expect(extra.status).toBe(200);
  expect(Date.parse(extra.data.accessUntil) - Date.parse(before)).toBe(3 * BILLING_DAY);
  const user = await db.user.findUniqueOrThrow({ where: { id: u.id } });
  expect(await service.hasCourseAccess(user, new Date(extra.data.accessUntil))).toBe(false);
});

it('serializes simultaneous grants without losing the previous paid or free days', async () => {
  const actor = await account(),
    u = await account();
  await db.user.update({ where: { id: actor.id }, data: { role: 'ADMIN' } });
  const before = await db.billingAccount.findUniqueOrThrow({ where: { userId: u.id } });
  const results = await Promise.all(
    [7, 30].map((days) =>
      call(
        '/admin/users/' + u.id + '/access',
        'POST',
        { requestId: randomUUID(), days, reason: 'Ранний доступ' },
        actor.cookie,
      ),
    ),
  );
  expect(results.map((r) => r.status)).toEqual([200, 200]);
  const updatedAccount = await db.billingAccount.findUniqueOrThrow({ where: { userId: u.id } });
  expect(updatedAccount.accessUntil!.getTime() - before.trialEndsAt!.getTime()).toBe(
    37 * BILLING_DAY,
  );
  await db.user.update({ where: { id: actor.id }, data: { role: 'USER' } });
  await expect(
    service.grantComplimentaryAccess(u.id, actor.id, {
      requestId: randomUUID(),
      days: 1,
      reason: 'Уже нет прав',
    }),
  ).rejects.toMatchObject({ status: 403 });
});

it('does not replace administrator rights when a role changes during a grant', async () => {
  const actor = await account(),
    u = await expired();
  await db.user.update({ where: { id: actor.id }, data: { role: 'ADMIN' } });
  let release!: () => void, signal!: () => void;
  const gate = new Promise<void>((r) => {
      release = r;
    }),
    ready = new Promise<void>((r) => {
      signal = r;
    });
  const promotion = db.$transaction(
    async (tx) => {
      await tx.user.update({ where: { id: u.id }, data: { role: 'ADMIN' } });
      signal();
      await gate;
    },
    { timeout: 10000 },
  );
  await ready;
  const result = service
    .grantComplimentaryAccess(u.id, actor.id, {
      requestId: randomUUID(),
      days: 7,
      reason: 'Проверка изменения прав',
    })
    .then(
      () => null,
      (e) => e,
    );
  try {
    await new Promise((r) => setTimeout(r, 200));
  } finally {
    release();
  }
  await promotion;
  expect(await result).toMatchObject({ status: 409 });
  expect((await db.user.findUniqueOrThrow({ where: { id: u.id } })).role).toBe('ADMIN');
  expect(await db.billingGrant.count({ where: { userId: u.id } })).toBe(0);
});

it('shows expiry reminders only inside 48 hours and suppresses them when access is extended', async () => {
  const u = await account(),
    actor = await account(),
    now = new Date(),
    end = new Date(now.getTime() + 49 * 3600000);
  await db.billingAccount.update({ where: { userId: u.id }, data: { trialEndsAt: end } });
  const user = await db.user.findUniqueOrThrow({ where: { id: u.id } });
  expect((await service.subscriptionSnapshot(user, now)).reminder).toBeNull();
  expect(
    (await service.subscriptionSnapshot(user, new Date(now.getTime() + 3600000))).reminder,
  ).toMatchObject({ kind: 'trial', endsAt: end.toISOString() });
  expect((await service.subscriptionSnapshot(user, end)).reminder).toBeNull();
  await db.user.update({ where: { id: actor.id }, data: { role: 'ADMIN' } });
  await service.grantComplimentaryAccess(
    u.id,
    actor.id,
    { requestId: randomUUID(), days: 7, reason: 'Продление раннего доступа' },
    now,
  );
  expect(
    (await service.subscriptionSnapshot(user, new Date(now.getTime() + 3600000))).reminder,
  ).toBeNull();
  const deadline = new Date(end.getTime() + 7 * BILLING_DAY);
  expect(
    (await service.subscriptionSnapshot(user, new Date(deadline.getTime() - BILLING_DAY))).reminder,
  ).toMatchObject({ kind: 'access', endsAt: deadline.toISOString() });
});

it('preserves every complimentary day when a paid period is refunded', async () => {
  const actor = await account(),
    u = await paid();
  await db.user.update({ where: { id: actor.id }, data: { role: 'ADMIN' } });
  const order = await db.billingOrder.findUniqueOrThrow({ where: { id: u.order } });
  await service.grantComplimentaryAccess(u.id, actor.id, {
    requestId: randomUUID(),
    days: 7,
    reason: 'Компенсация за участие',
  });
  const gift = await db.billingGrant.findFirstOrThrow({ where: { userId: u.id } });
  expect(gift.startAt).toEqual(order.periodEnd);
  await service.requestRefund(u.id, {
    requestId: randomUUID(),
    orderId: order.id,
    reason: 'service_issue',
    comment: 'Полный возврат по обращению',
  });
  const refund = await db.billingRefund.findFirstOrThrow({ where: { userId: u.id } });
  await service.processRefund(refund.id, actor.id, 'approve', 'Полный возврат без удержаний');
  const changed = await db.billingGrant.findUniqueOrThrow({ where: { id: gift.id } }),
    updated = await db.billingAccount.findUniqueOrThrow({ where: { userId: u.id } });
  expect(changed.endAt.getTime() - changed.startAt.getTime()).toBe(7 * BILLING_DAY);
  expect(updated.accessUntil).toEqual(changed.endAt);
  expect(changed.startAt.getTime()).toBeLessThanOrEqual(Date.now());
  expect(updated.accessUntil!.getTime()).toBeGreaterThan(Date.now() + 6 * BILLING_DAY);
  expect(
    (await db.billingOrder.findUniqueOrThrow({ where: { id: order.id } })).accessCancelledAt,
  ).not.toBeNull();
});
