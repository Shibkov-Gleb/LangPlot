import { createVerify, X509Certificate } from 'node:crypto';
import { z } from 'zod';
import { ApiError } from './errors.js';
import { ROBOKASSA_CERTIFICATE } from './robokassa-certificate.js';
import { amountInKopeks } from './robokassa.js';

const Notification = z
  .object({
    header: z.object({
      type: z.literal('PaymentStateNotification'),
      version: z.literal('1.0.0'),
      timestamp: z.string().regex(/^\d{10,11}$/),
    }),
    data: z
      .object({
        shop: z.string().min(1).max(100),
        opKey: z
          .string()
          .min(1)
          .max(200)
          .regex(/^[A-Za-z0-9_-]+$/),
        invId: z.string().regex(/^\d{1,20}$/),
        paymentMethod: z.string().max(100),
        incSum: z.string().max(24),
        state: z.string().regex(/^[A-Z_]{1,40}$/),
      })
      .passthrough(),
  })
  .passthrough();

/** No remote JOSE keys are trusted; certificate rotation is a reviewed code update. */
export function verifyResult2(
  body: unknown,
  merchant: string,
  now = new Date(),
  certificate = ROBOKASSA_CERTIFICATE,
) {
  if (!merchant) throw new ApiError(503, 'ROBOKASSA_KEYS_MISSING', 'Магазин не настроен.');
  let token = body;
  if (typeof token === 'string' && token.trim().startsWith('"')) {
    try {
      token = JSON.parse(token);
    } catch {
      token = null;
    }
  }
  if (
    typeof token !== 'string' ||
    token.length > 24000 ||
    !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token.trim())
  )
    throw new ApiError(400, 'INVALID_RESULT2', 'Некорректный формат Result2.');
  const [header, payload, signature] = token.trim().split('.') as [string, string, string];
  let jose: unknown;
  try {
    jose = JSON.parse(Buffer.from(header, 'base64url').toString('utf8'));
  } catch {
    throw new ApiError(400, 'INVALID_RESULT2', 'Некорректный заголовок Result2.');
  }
  // Reject alg=none, algorithm confusion, crit and attacker-controlled key URLs.
  if (
    !z
      .object({ alg: z.literal('RS256'), typ: z.literal('JWT').optional() })
      .strict()
      .safeParse(jose).success
  )
    throw new ApiError(400, 'INVALID_RESULT2_SIGNATURE', 'Недопустимый алгоритм Result2.');
  const cert = new X509Certificate(certificate);
  if (now.getTime() < Date.parse(cert.validFrom) || now.getTime() > Date.parse(cert.validTo))
    throw new ApiError(
      503,
      'RESULT2_CERTIFICATE_EXPIRED',
      'Требуется обновить сертификат Robokassa.',
    );
  const verifier = createVerify('RSA-SHA256')
    .update(header + '.' + payload)
    .end();
  if (!verifier.verify(cert.publicKey, Buffer.from(signature, 'base64url')))
    throw new ApiError(400, 'INVALID_RESULT2_SIGNATURE', 'Подпись Result2 не подтверждена.');
  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    throw new ApiError(400, 'INVALID_RESULT2', 'Некорректные данные Result2.');
  }
  const parsed = Notification.safeParse(decoded);
  if (!parsed.success) throw new ApiError(400, 'INVALID_RESULT2', 'Неизвестный формат Result2.');
  const message = parsed.data;
  const providerAt = new Date(Number(message.header.timestamp) * 1000);
  // Provider retries can be delayed. Replay protection belongs to the durable inbox.
  if (
    message.data.shop !== merchant ||
    providerAt.getTime() > now.getTime() + 300000 ||
    providerAt.getTime() < Date.parse(cert.validFrom)
  )
    throw new ApiError(400, 'INVALID_RESULT2_SHOP', 'Магазин или время Result2 не совпадают.');
  const amount = amountInKopeks(message.data.incSum);
  if (amount > 2147483647)
    throw new ApiError(400, 'INVALID_PAYMENT_AMOUNT', 'Сумма превышает допустимый предел.');
  return { message, providerAt, amount };
}
