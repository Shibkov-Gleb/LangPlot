import { beforeAll, afterAll, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';
import { purgePlan, purgeStatements, userTables } from '../../scripts/server/purge-users.mjs';

const schema = 'langplot_purge_' + randomUUID().replaceAll('-', '');
let db: PrismaClient;
const table = (name: string) => {
  if (!/^langplot_purge_[a-f0-9]+$/.test(schema) || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name))
    throw Error('Unsafe test table');
  return `"${schema}"."${name}"`;
};
beforeAll(async () => {
  process.loadEnvFile(path.resolve('.env'));
  const url = new URL(process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL!);
  url.searchParams.set('schema', schema);
  execFileSync(
    process.execPath,
    [
      path.resolve('apps/api/node_modules/prisma/build/index.js'),
      'migrate',
      'deploy',
      '--schema',
      path.resolve('apps/api/prisma/schema.prisma'),
    ],
    {
      env: { ...process.env, DATABASE_URL: url.toString() },
      stdio: 'pipe',
      windowsHide: true,
    },
  );
  db = new PrismaClient({ datasourceUrl: url.toString() });
}, 90000);
afterAll(async () => {
  if (!db) return;
  if (!/^langplot_purge_[a-f0-9]+$/.test(schema)) throw Error('Unsafe cleanup');
  await db.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
  await db.$disconnect();
});
async function counts(): Promise<Record<string, number>> {
  const tables = await db.$queryRawUnsafe<{ tablename: string }[]>(
    `SELECT tablename FROM pg_tables WHERE schemaname = '${schema}'`,
  );
  return Object.fromEntries(
    await Promise.all(
      tables.map(async ({ tablename }) => {
        const [row] = await db.$queryRawUnsafe<{ count: bigint }[]>(
          `SELECT count(*) FROM ${table(tablename)}`,
        );
        return [tablename, Number(row!.count)];
      }),
    ),
  );
}
async function purge(plan: ReturnType<typeof purgePlan>) {
  return db.$transaction(
    async (tx) => {
      for (const statement of purgeStatements(plan, schema)) await tx.$executeRawUnsafe(statement);
    },
    { timeout: 20000 },
  );
}

it('clears all accounts including admins, orphan visits and restricted references, retaining content, tariff and migrations', async () => {
  const owner = await db.user.create({
    data: { role: 'SUPERADMIN', email: 'purge-owner@test.invalid', name: 'Owner' },
  });
  const student = await db.user.create({
    data: { role: 'USER', email: 'purge-student@test.invalid', name: 'Student' },
  });
  await db.user.createMany({ data: [{ role: 'ADMIN' }, { role: 'SUBSCRIBER' }] });
  await db.session.create({
    data: {
      userId: student.id,
      tokenHash: randomUUID(),
      expiresAt: new Date(Date.now() + 3600000),
    },
  });
  await db.ownerInvite.create({
    data: { id: 'initial', tokenHash: 'old-link', expiresAt: new Date() },
  });
  await db.crmEvent.create({
    data: { userId: student.id, authorId: owner.id, text: 'private CRM' },
  });
  const content = await db.contentVersion.create({
    data: {
      packageId: 'purge-course',
      version: '1',
      language: 'en',
      level: 'A2',
      status: 'published',
      data: { keep: true },
    },
  });
  const play = await db.playthrough.create({
    data: {
      userId: student.id,
      contentVersionId: content.id,
      language: 'en',
      state: { private: true },
    },
  });
  await db.chatExchange.create({
    data: {
      playthroughId: play.id,
      requestId: randomUUID(),
      text: 'private message',
      reply: 'private reply',
    },
  });
  await db.studioJob.create({
    data: { userId: owner.id, brief: 'private draft', language: 'en', level: 'A2' },
  });
  await db.productVisit.create({
    data: {
      id: randomUUID(),
      variant: 'original',
      source: 'test',
      guestDays: { create: { day: '2026-12-01', firstAt: new Date() } },
    },
  });
  await db.contactExport.create({ data: { authorId: owner.id, rows: 4 } });
  await db.reportSetup.upsert({
    where: { id: 'analytics' },
    create: { id: 'analytics' },
    update: {},
  });
  const plan = await db.billingPlan.findFirstOrThrow();
  await db.billingAccount.create({ data: { userId: student.id } });
  await db.billingGrant.create({
    data: {
      userId: student.id,
      actorId: owner.id,
      actorName: 'Owner',
      requestId: randomUUID(),
      days: 7,
      reason: 'Проверка очистки',
      startAt: new Date(),
      endAt: new Date(Date.now() + 7 * 86400000),
    },
  });
  await db.robokassaNotification.create({
    data: {
      shop: 'purge-test',
      opKey: randomUUID(),
      invoiceId: '123',
      state: 'OK',
      amount: 49900,
      paymentMethod: 'BankCard',
      providerAt: new Date(),
      payload: { privateEmail: student.email },
    },
  });
  await db.hostedSubscription.create({
    data: {
      userId: student.id,
      subscriptionId: randomUUID(),
      merchantLogin: 'purge-test',
      email: student.email!,
      verifiedAt: new Date(),
      codeHash: 'private-test-hash',
    },
  });
  const order = await db.billingOrder.create({
    data: {
      userId: student.id,
      requestId: randomUUID(),
      amount: plan.amount,
      hours: plan.hours,
      planId: plan.id,
      legalVersion: 'test',
      consentText: 'test',
      email: 'purge-student@test.invalid',
      autoRenew: false,
      accountRevision: 0,
    },
  });
  await db.billingRefund.create({
    data: {
      userId: student.id,
      orderId: order.id,
      requestId: randomUUID(),
      amount: 100,
      reason: 'UNUSED_TIME',
      dueAt: new Date(),
      calculation: {},
    },
  });
  // Optional tables also exist in newer deployed schemas; use SQL to avoid coupling the tool to a generated client revision.
  const before = await counts();
  if ('MarketingCampaign' in before)
    await db.$executeRawUnsafe(
      `INSERT INTO ${table('MarketingCampaign')} ("id","authorId","subject","text","updatedAt") VALUES ('purge-campaign','${owner.id}','test','private text',now())`,
    );
  const plans = await db.billingPlan.findMany(),
    migrationCount = before._prisma_migrations;
  const removal = purgePlan({ counts: await counts() });
  await purge(removal);
  const after = await counts();
  for (const name of userTables) if (name in after) expect(after[name], name).toBe(0);
  expect(await db.contentVersion.findUnique({ where: { id: content.id } })).toEqual(content);
  expect(await db.billingPlan.findMany()).toEqual(plans);
  expect(after._prisma_migrations).toBe(migrationCount);
  const [sequence] = await db.$queryRawUnsafe<{ value: bigint }[]>(
    `SELECT nextval(pg_get_serial_sequence('${table('BillingOrder')}', 'invoiceId')) AS value`,
  );
  expect(Number(sequence!.value)).toBeGreaterThan(order.invoiceId);
  await purge(purgePlan({ counts: after })); // A retry over an already empty database is safe.
});

it('an unexpected FK from preserved content rolls back the entire purge', async () => {
  const user = await db.user.create({ data: { name: 'must survive rollback' } });
  await db.$executeRawUnsafe(
    `ALTER TABLE ${table('ContentVersion')} ADD COLUMN "unexpectedUserId" text REFERENCES ${table('User')}(id)`,
  );
  await db.$executeRawUnsafe(
    `UPDATE ${table('ContentVersion')} SET "unexpectedUserId" = '${user.id}'`,
  );
  const before = await counts();
  await expect(purge(purgePlan({ counts: before }))).rejects.toThrow();
  expect(await counts()).toEqual(before);
  expect(await db.user.findUnique({ where: { id: user.id } })).not.toBeNull();
  await db.$executeRawUnsafe(
    `ALTER TABLE ${table('ContentVersion')} DROP COLUMN "unexpectedUserId"`,
  );
});

it('a table introduced after preview is caught inside the transaction before truncation', async () => {
  const before = await counts(),
    plan = purgePlan({ counts: before });
  await db.$executeRawUnsafe(`CREATE TABLE ${table('UnknownUserTable')} (id text)`);
  await expect(purge(plan)).rejects.toThrow(/Unknown table/);
  expect(await db.user.count()).toBe(before.User);
  await db.$executeRawUnsafe(`DROP TABLE ${table('UnknownUserTable')}`);
});
