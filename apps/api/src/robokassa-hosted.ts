import type { Prisma } from '@prisma/client';
import { db } from './db.js';
import { config } from './config.js';
import { ApiError } from './errors.js';
import { verifyResult2 } from './robokassa-result2.js';

/** Acknowledgement means durably received, not credited to a guessed account. */
export async function acceptHostedNotification(body: unknown) {
  const { message, providerAt, amount } = verifyResult2(body, config.ROBOKASSA_MERCHANT_LOGIN);
  const data = message.data;
  const key = { shop: data.shop, opKey: data.opKey, state: data.state };
  await db.robokassaNotification.createMany({
    data: [
      {
        ...key,
        invoiceId: data.invId,
        amount,
        paymentMethod: data.paymentMethod,
        providerAt,
        payload: message as Prisma.InputJsonValue,
        status: data.state === 'OK' ? 'UNMATCHED' : 'IGNORED',
      },
    ],
    skipDuplicates: true,
  });
  await db.$transaction(async (tx) => {
    const saved = await tx.robokassaNotification.findUniqueOrThrow({
      where: { shop_opKey_state: key },
    });
    await tx.$queryRaw`SELECT "id" FROM "RobokassaNotification" WHERE "id"=${saved.id} FOR UPDATE`;
    const stored = await tx.robokassaNotification.findUniqueOrThrow({ where: { id: saved.id } });
    if (
      stored.invoiceId !== data.invId ||
      (stored.source !== 'RESULTURL' &&
        (stored.amount !== amount || stored.paymentMethod !== data.paymentMethod))
    )
      throw new ApiError(409, 'RESULT2_CONFLICT', 'Получены противоречивые данные операции.');
    if (stored.source === 'RESULTURL')
      await tx.robokassaNotification.update({
        where: { id: stored.id },
        data: {
          source: 'BOTH',
          payload: message as Prisma.InputJsonValue,
          amount,
          paymentMethod: data.paymentMethod,
        },
      });
  });
  // InvId is provider-generated in hosted subscriptions. It MUST NOT be looked up
  // as BillingOrder.invoiceId: independently allocated numbers can collide.
  return 'OK' + data.invId;
}
