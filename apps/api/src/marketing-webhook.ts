import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { config } from './config.js';
import { db } from './db.js';
import { revokeMarketing } from './marketing-preferences.js';

export function verifyGoWebhook(raw: string, key: string) {
  // Unisender Go signs the original JSON by replacing auth with the API key.
  const pattern = /("auth"\s*:\s*")([a-f0-9]{32})(")/g;
  const matches = [...raw.matchAll(pattern)];
  if (matches.length !== 1) return false;
  const unsigned = raw.replace(
    pattern,
    (_m, a, _hash, b) => a + JSON.stringify(key).slice(1, -1) + b,
  );
  const expected = createHash('md5').update(unsigned).digest();
  return timingSafeEqual(expected, Buffer.from(matches[0]![2]!, 'hex'));
}
const Payload = z
  .object({
    events_by_user: z
      .array(
        z
          .object({
            events: z
              .array(
                z
                  .object({
                    event_name: z.string(),
                    event_data: z
                      .object({
                        email: z.string().email().optional(),
                        status: z.string().optional(),
                        job_id: z.string().optional(),
                        metadata: z
                          .object({ delivery_id: z.string().uuid().optional() })
                          .passthrough()
                          .optional(),
                      })
                      .passthrough()
                      .optional(),
                  })
                  .passthrough(),
              )
              .max(1000),
          })
          .passthrough(),
      )
      .max(10),
  })
  .passthrough();
export async function marketingWebhook(req: Request & { rawBody?: string }, res: Response) {
  const key = config.UNISENDER_GO_API_KEY;
  if (!key) {
    res.status(503).json({ error: 'MAIL_NOT_CONFIGURED' });
    return;
  }
  if (!req.rawBody || !verifyGoWebhook(req.rawBody, key)) {
    res.status(401).json({ error: 'INVALID_SIGNATURE' });
    return;
  }
  const parsed = Payload.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'INVALID_WEBHOOK' });
    return;
  }
  for (const group of parsed.data.events_by_user)
    for (const event of group.events) {
      const data = event.event_data;
      if (event.event_name !== 'transactional_email_status' || !data?.email || !data.status)
        continue;
      const identifier = data.metadata?.delivery_id
        ? { id: data.metadata.delivery_id }
        : data.job_id
          ? { providerJobId: data.job_id }
          : null;
      if (!identifier) continue;
      const delivery = await db.marketingDelivery.findFirst({
        where: { ...identifier, user: { email: data.email.toLowerCase() } },
      });
      if (!delivery) continue;
      await db.marketingDelivery.update({
        where: { id: delivery.id },
        data: { providerStatus: data.status.slice(0, 80) },
      });
      if (['unsubscribed', 'spam'].includes(data.status))
        await revokeMarketing(delivery.userId, 'unisender-' + data.status);
      // Provider "subscribed" is never a substitute for two fresh LangPlot consents.
    }
  res.json({ ok: true });
}
