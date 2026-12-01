import { beforeAll, beforeEach, afterAll, describe, it, expect } from 'vitest';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { Server } from 'node:http';
import type { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { LEGAL_VERSION } from '../../packages/shared/src/legal';

let db: PrismaClient,
  server: Server,
  base = '',
  admin = '',
  student = '';
let processOne: typeof import('../../apps/api/src/marketing-routes').processMarketingDelivery;
let recover: typeof import('../../apps/api/src/marketing-routes').recoverMarketing;
const schema = 'langplot_marketing_' + randomUUID().replaceAll('-', '');
const originalFetch = globalThis.fetch;
let calls: { body: any; headers: HeadersInit | undefined }[] = [];
let providerMode: 'success' | 'unknown' = 'success';
const consents = { termsAccepted: true, personalDataConsent: true, legalVersion: LEGAL_VERSION };
async function request(route: string, method = 'GET', data?: unknown, cookie = admin) {
  const r = await originalFetch(base + route, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:3000',
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  return { status: r.status, data: await r.json(), headers: r.headers };
}
async function account(role: 'ADMIN' | 'USER' = 'USER') {
  const user = await db.user.create({
    data: {
      name: 'Тест',
      email: randomUUID() + '@marketing.invalid',
      passwordHash: 'fixture',
      role,
    },
  });
  const token = randomBytes(32).toString('hex');
  await db.session.create({
    data: {
      userId: user.id,
      tokenHash: createHash('sha256').update(token).digest('hex'),
      expiresAt: new Date(Date.now() + 3600000),
    },
  });
  return { user, cookie: 'langplot_session=' + token };
}
async function optedIn() {
  const fixture = await account();
  expect(
    (
      await request(
        '/profile/marketing',
        'PUT',
        { legalVersion: LEGAL_VERSION, marketingDataConsent: true, advertisingConsent: true },
        fixture.cookie,
      )
    ).status,
  ).toBe(200);
  return fixture;
}
async function draft() {
  const r = await request('/admin/campaigns', 'POST', {
    subject: 'Новый курс',
    text: 'Привет! <script>alert(1)</script>\nУзнайте о новых уроках.',
  });
  expect(r.status).toBe(201);
  return r.data.campaign;
}
async function start(c: any) {
  return request('/admin/campaigns/' + c.id + '/send', 'POST', {
    confirm: 'SEND_TO_CONSENTED',
    updatedAt: c.updatedAt,
  });
}
beforeAll(async () => {
  process.loadEnvFile('.env');
  const url = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL!);
  url.searchParams.set('schema', schema);
  Object.assign(process.env, {
    DATABASE_URL: url.toString(),
    NODE_ENV: 'test',
    UI_VARIANT: 'original',
    CHAT_PROVIDER: 'local',
    MAIL_PROVIDER: 'unisender-go',
    MARKETING_ENABLED: 'true',
    UNISENDER_GO_API_KEY: 'integration-key',
    MAIL_FROM_EMAIL: 'news@langplot.ru',
    WEB_ORIGIN: 'http://localhost:3000',
    MAIL_PUBLIC_ORIGIN: 'https://langplot.ru',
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
  ({ db } = await import('../../apps/api/src/db'));
  const { app, finishRoutes } = await import('../../apps/api/src/app');
  const { registerCoreRoutes } = await import('../../apps/api/src/routes');
  ({ processMarketingDelivery: processOne, recoverMarketing: recover } =
    await import('../../apps/api/src/marketing-routes'));
  registerCoreRoutes();
  finishRoutes();
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((r) => server.on('listening', r));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Missing server');
  base = 'http://127.0.0.1:' + address.port + '/api';
  admin = (await account('ADMIN')).cookie;
  student = (await account()).cookie;
  globalThis.fetch = (async (input: any, init?: RequestInit) => {
    if (String(input).startsWith('https://goapi.unisender.ru/')) {
      calls.push({ body: JSON.parse(String(init?.body)), headers: init?.headers });
      if (providerMode === 'unknown') throw new TypeError('network unavailable');
      return new Response(JSON.stringify({ status: 'success', job_id: 'job-' + calls.length }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return originalFetch(input, init);
  }) as typeof fetch;
}, 90000);
beforeEach(async () => {
  calls = [];
  providerMode = 'success';
  await db.marketingCampaign.deleteMany();
  await db.user.updateMany({ data: { marketingDataConsentAt: null, advertisingConsentAt: null } });
});
afterAll(async () => {
  globalThis.fetch = originalFetch;
  if (server) await new Promise<void>((r) => server.close(() => r()));
  if (db) {
    if (!/^langplot_marketing_[a-f0-9]+$/.test(schema)) throw Error('Unsafe schema');
    await db.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
    await db.$disconnect();
  }
});

describe.sequential('registration consents and advertising mail', () => {
  it('enforces explicit current terms and account-data consent on the server', async () => {
    const data = {
      email: randomUUID() + '@marketing.invalid',
      name: 'Без согласия',
      password: 'password123',
    };
    expect((await request('/session/register', 'POST', data, '')).status).toBe(400);
    expect(
      (
        await request(
          '/session/register',
          'POST',
          { ...data, ...consents, termsAccepted: false },
          '',
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await request(
          '/session/register',
          'POST',
          { ...data, ...consents, personalDataConsent: false },
          '',
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await request(
          '/session/register',
          'POST',
          { ...data, ...consents, legalVersion: 'old' },
          '',
        )
      ).status,
    ).toBe(400);
    const r = await request('/session/register', 'POST', { ...data, ...consents }, '');
    expect(r.status).toBe(200);
    expect(r.data.user.marketingSubscribed).toBe(false);
    const records = await db.consentRecord.findMany({ where: { userId: r.data.user.id } });
    expect(records).toHaveLength(4);
    expect(
      records
        .filter((r) => r.granted)
        .map((r) => r.kind)
        .sort(),
    ).toEqual(['ACCOUNT_DATA', 'TERMS']);
    expect(records.every((r) => r.version === LEGAL_VERSION && r.source === 'registration')).toBe(
      true,
    );
  });
  it('does not subscribe legacy users or users with only one advertising consent', async () => {
    const legacy = await account();
    expect(
      (await request('/profile', 'GET', undefined, legacy.cookie)).data.user.marketingSubscribed,
    ).toBe(false);
    const partial = await request(
      '/profile/marketing',
      'PUT',
      { legalVersion: LEGAL_VERSION, marketingDataConsent: true, advertisingConsent: false },
      legacy.cookie,
    );
    expect(partial.data.user.marketingSubscribed).toBe(false);
    expect((await request('/admin/campaigns')).data.eligible).toBe(0);
    await optedIn();
    expect((await request('/admin/campaigns')).data.eligible).toBe(1);
    const oldDate = new Date('2025-01-01T00:00:00Z');
    await db.user.update({
      where: { id: legacy.user.id },
      data: {
        marketingConsentVersion: 'previous-version',
        marketingDataConsentAt: oldDate,
        advertisingConsentAt: oldDate,
      },
    });
    expect((await request('/admin/campaigns')).data.eligible).toBe(1);
    await request(
      '/profile/marketing',
      'PUT',
      {
        legalVersion: LEGAL_VERSION,
        marketingDataConsent: true,
        advertisingConsent: true,
      },
      legacy.cookie,
    );
    const renewed = await db.user.findUniqueOrThrow({ where: { id: legacy.user.id } });
    expect(renewed.marketingDataConsentAt!.getTime()).toBeGreaterThan(oldDate.getTime());
    expect(renewed.advertisingConsentAt!.getTime()).toBeGreaterThan(oldDate.getTime());
    expect((await request('/admin/campaigns')).data.eligible).toBe(2);
    await db.user.update({
      where: { id: legacy.user.id },
      data: { marketingConsentVersion: '1.6-2026-11-20' },
    });
    expect((await request('/admin/campaigns')).data.eligible).toBe(2);
    expect(
      (await request('/profile', 'GET', undefined, legacy.cookie)).data.user.marketingSubscribed,
    ).toBe(true);
  });
  it('protects the mail panel and rejects caller-supplied audiences', async () => {
    expect((await request('/admin/campaigns', 'GET', undefined, '')).status).toBe(401);
    expect((await request('/admin/campaigns', 'GET', undefined, student)).status).toBe(403);
    const c = await draft();
    expect(calls).toHaveLength(0);
    expect(
      (
        await request('/admin/campaigns/' + c.id + '/send', 'POST', {
          confirm: 'SEND_TO_CONSENTED',
          updatedAt: c.updatedAt,
          recipients: ['other@example.com'],
        })
      ).status,
    ).toBe(400);
    expect((await start(c)).status).toBe(409);
  });
  it('rechecks consent after the campaign has been queued', async () => {
    const fixture = await optedIn(),
      c = await draft();
    expect((await start(c)).status).toBe(200);
    await request(
      '/profile/marketing',
      'PUT',
      { legalVersion: LEGAL_VERSION, marketingDataConsent: false, advertisingConsent: false },
      fixture.cookie,
    );
    await processOne();
    expect(calls).toHaveLength(0);
    expect((await db.marketingDelivery.findFirstOrThrow()).status).toBe('SKIPPED');
  });
  it('submits once, escapes HTML and allows no-login opt-out without changing consent on GET', async () => {
    const fixture = await optedIn(),
      c = await draft();
    expect((await start(c)).status).toBe(200);
    expect((await start(c)).status).toBe(409);
    await processOne();
    await processOne();
    expect(calls).toHaveLength(1);
    const message = calls[0]!.body.message;
    expect(message.recipients).toHaveLength(1);
    expect(message.recipients[0].email).toBe(fixture.user.email);
    expect(message.body.html).toContain('&lt;script&gt;');
    expect(message.body.html).not.toContain('<script>');
    expect(message.track_read).toBe(0);
    expect(message.track_links).toBe(0);
    expect(message.skip_unsubscribe).toBe(0);
    expect(message.bypass_unsubscribed).toBe(0);
    expect(JSON.stringify(message)).not.toContain('integration-key');
    const delivery = await db.marketingDelivery.findFirstOrThrow();
    expect(delivery.status).toBe('ACCEPTED');
    expect(message.idempotence_key).toBe(delivery.id);
    const url = message.headers['List-Unsubscribe']
      .slice(1, -1)
      .replace('https://langplot.ru/api', base);
    expect((await originalFetch(url)).status).toBe(200);
    expect(
      (await request('/profile', 'GET', undefined, fixture.cookie)).data.user.marketingSubscribed,
    ).toBe(true);
    expect(
      (
        await originalFetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'List-Unsubscribe=One-Click',
        })
      ).status,
    ).toBe(200);
    expect(
      (await request('/profile', 'GET', undefined, fixture.cookie)).data.user.marketingSubscribed,
    ).toBe(false);
  });
  it('authenticates provider opt-outs and never restores consent from provider subscribed events', async () => {
    const fixture = await optedIn(),
      c = await draft();
    await start(c);
    await processOne();
    const delivery = await db.marketingDelivery.findFirstOrThrow();
    const probe = await originalFetch(base + '/marketing/provider-webhook');
    expect(probe.status).toBe(200);
    expect(await probe.json()).toEqual({ ok: true });
    expect(
      (await request('/profile', 'GET', undefined, fixture.cookie)).data.user.marketingSubscribed,
    ).toBe(true);
    async function event(status: string, valid = true) {
      let raw = JSON.stringify({
        auth: '',
        events_by_user: [
          {
            events: [
              {
                event_name: 'transactional_email_status',
                event_data: {
                  email: fixture.user.email,
                  status,
                  metadata: { delivery_id: delivery.id },
                },
              },
            ],
          },
        ],
      });
      const hash = createHash('md5')
        .update(raw.replace('"auth":""', '"auth":"integration-key"'))
        .digest('hex');
      raw = raw.replace('"auth":""', '"auth":"' + (valid ? hash : '0'.repeat(32)) + '"');
      return originalFetch(base + '/marketing/provider-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: raw,
      });
    }
    expect((await event('unsubscribed', false)).status).toBe(401);
    expect(
      (await request('/profile', 'GET', undefined, fixture.cookie)).data.user.marketingSubscribed,
    ).toBe(true);
    expect((await event('unsubscribed')).status).toBe(200);
    await event('subscribed');
    expect(
      (await request('/profile', 'GET', undefined, fixture.cookie)).data.user.marketingSubscribed,
    ).toBe(false);
  });
  it('does not resend an uncertain or interrupted submission', async () => {
    await optedIn();
    const c = await draft();
    await start(c);
    providerMode = 'unknown';
    await processOne();
    await recover();
    await processOne();
    expect(calls).toHaveLength(1);
    expect((await db.marketingDelivery.findFirstOrThrow()).status).toBe('UNKNOWN');
  });
  it('shows advertising subscription in the CRM and permits only revocation by staff', async () => {
    const fixture = await optedIn();
    const detail = await request('/admin/users/' + fixture.user.id);
    expect(detail.data.user.marketingSubscribed).toBe(true);
    expect(detail.data.user.marketingConsentVersion).toBe(LEGAL_VERSION);
    expect((await request('/admin/users?marketing=yes')).data.users.map((u: any) => u.id)).toEqual([
      fixture.user.id,
    ]);
    expect(
      (await request('/admin/users/' + fixture.user.id + '/marketing-revoke', 'POST', {})).status,
    ).toBe(200);
    expect(
      (await request('/profile', 'GET', undefined, fixture.cookie)).data.user.marketingSubscribed,
    ).toBe(false);
  });
});
