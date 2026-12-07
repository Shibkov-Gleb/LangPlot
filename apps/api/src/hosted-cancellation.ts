import { db } from './db.js';
import { locked, notice } from './billing-service.js';
import { HostedSubscriptionClient } from './robokassa-hosted-client.js';

// Persist the withdrawal before making any network request. A restart, timeout,
// or duplicate click must neither lose the command nor reopen paid access.
export async function dispatchHostedStop(
  userId: string,
  client = new HostedSubscriptionClient(),
  now = new Date(),
) {
  const row = await locked(userId, async (tx) => {
    const row = await tx.hostedSubscription.findUnique({ where: { userId } });
    if (row?.status !== 'STOP_REQUESTED' || !row.cancelRequestedAt) return null;
    const delay = Math.min(15, Math.max(1, row.stopAttempts)) * 60000;
    if (row.stopAttemptAt && row.stopAttemptAt.getTime() + delay > now.getTime()) return null;
    await tx.hostedSubscription.update({
      where: { id: row.id },
      data: { stopAttemptAt: now, stopAttempts: { increment: 1 }, stopError: null },
    });
    return row;
  });
  if (!row) return;
  try {
    if (!row.verifiedAt || !row.consentAt) throw new Error('BINDING_INVALID');
    const subscriberId =
      row.providerSubscriberId ?? (await client.subscriber(row.subscriptionId, row.email));
    // Save the resolved target before sending the cancellation. Recoveries use
    // the same target, even if the acknowledgement was lost in transit.
    await db.hostedSubscription.update({
      where: { id: row.id },
      data: { providerSubscriberId: subscriberId },
    });
    await client.stop(row.subscriptionId, subscriberId);
    await locked(userId, async (tx) => {
      const current = await tx.hostedSubscription.findUniqueOrThrow({ where: { id: row.id } });
      if (current.status !== 'STOP_REQUESTED') return;
      await tx.hostedSubscription.update({
        where: { id: row.id },
        data: {
          status: 'STOPPED',
          stoppedAt: new Date(),
          stopError: null,
          cancelActorId: null,
          cancelEvidence: 'Robokassa UnsubscribeSubscriber: success=true',
        },
      });
      await notice(
        tx,
        userId,
        'hosted-stopped:' + row.id,
        'RENEWAL_STOPPED',
        'Автопродление отключено в Robokassa. Оплаченный доступ сохраняется до окончания срока.',
      );
    });
  } catch (error) {
    // Never log provider URLs, subscriber IDs, emails or arbitrary response text.
    const code =
      error instanceof Error &&
      ['BINDING_INVALID', 'PROVIDER_STOP_UNCONFIRMED', 'PROVIDER_RESPONSE_INVALID'].includes(
        error.message,
      )
        ? error.message
        : 'PROVIDER_UNAVAILABLE';
    await db.hostedSubscription.updateMany({
      where: { id: row.id, status: 'STOP_REQUESTED', stopAttemptAt: now },
      data: { stopError: code },
    });
  }
}

export async function processHostedStops(
  now = new Date(),
  client = new HostedSubscriptionClient(),
) {
  // Filter the actual backoff before LIMIT: failing records must not starve
  // freshly queued cancellations behind them.
  const rows = await db.$queryRaw<{ userId: string }[]>`
    SELECT "userId" FROM "HostedSubscription"
    WHERE "status"='STOP_REQUESTED'
      AND ("stopAttemptAt" IS NULL OR "stopAttemptAt" <= ${now}
        - LEAST(15, GREATEST(1, "stopAttempts")) * INTERVAL '1 minute')
    ORDER BY "stopAttemptAt" ASC NULLS FIRST, "id" ASC LIMIT 10
  `;
  // Bounded parallelism keeps refunds and payment reconciliation responsive.
  for (let i = 0; i < rows.length; i += 3)
    await Promise.all(
      rows.slice(i, i + 3).map((row) => dispatchHostedStop(row.userId, client, now)),
    );
}
