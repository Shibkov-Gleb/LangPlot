import { z } from 'zod';
import { LEGAL_VERSION } from './legal';
export const BILLING_DAY = 86_400_000;
export const TRIAL_HOURS = 168;
export const PERIOD_HOURS = 720;
export const PRICE_KOPEKS = 49_900;
export function nextAccessStart(
  account: { accessUntil: Date | null; trialEndsAt: Date | null; terminatedAt: Date | null },
  now = new Date(),
) {
  return new Date(
    Math.max(
      now.getTime(),
      account.terminatedAt ? 0 : (account.accessUntil?.getTime() ?? 0),
      account.terminatedAt ? 0 : (account.trialEndsAt?.getTime() ?? 0),
    ),
  );
}
export const billingDate = (value: string | Date) =>
  new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Europe/Moscow',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value)) + ' МСК';
export const rubles = (kopeks: number) =>
  new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: kopeks % 100 ? 2 : 0,
  }).format(kopeks / 100);
export function unusedAmount(amount: number, start: Date, end: Date, at: Date) {
  const duration = end.getTime() - start.getTime();
  if (duration <= 0) throw Error('INVALID_BILLING_PERIOD');
  return Math.round(
    (amount * Math.max(0, Math.min(duration, end.getTime() - at.getTime()))) / duration,
  );
}
const date = z.string().datetime();
export const BillingPlan = z.object({
  id: z.string(),
  amount: z.number().int(),
  hours: z.number().int(),
  currency: z.literal('RUB'),
});
export const BillingOrder = z.object({
  id: z.string(),
  status: z.enum(['PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED']),
  kind: z.enum(['PURCHASE', 'RENEWAL']),
  amount: z.number().int(),
  createdAt: date,
  paidAt: date.nullable(),
  start: date.nullable(),
  end: date.nullable(),
  autoRenew: z.boolean(),
  simulated: z.boolean(),
  receiptStatus: z.string(),
  failure: z.string().nullable(),
  invoiceId: z.number().int().optional(),
  providerInvoiceId: z.string().nullable().default(null),
  checkoutAvailable: z.boolean().default(false),
  accessCancelledAt: date.nullable().default(null),
});
export const AccessGrant = z.object({
  id: z.string(),
  days: z.number().int(),
  reason: z.string(),
  actorName: z.string(),
  startAt: date,
  endAt: date,
  revokedAt: date.nullable(),
  createdAt: date,
});
export const AccessReminder = z.object({ kind: z.enum(['trial', 'access']), endsAt: date });
export const BillingRefund = z.object({
  id: z.string(),
  orderId: z.string(),
  amount: z.number().int(),
  reason: z.string(),
  status: z.enum(['REQUESTED', 'PROCESSING', 'UNKNOWN', 'SUCCEEDED', 'FAILED', 'REJECTED']),
  requestedAt: date,
  dueAt: date,
  processedAt: date.nullable(),
});
export const BillingResponse = z.object({
  subscriptionsMode: z.enum(['merchant', 'hosted']).default('merchant'),
  hosted: z
    .object({
      status: z.enum(['AWAITING_PAYMENT', 'ACTIVE', 'STOP_REQUESTED', 'STOPPED']),
      email: z.string().email(),
      emailVerified: z.boolean(),
      consentAt: date.nullable(),
      cancelRequestedAt: date.nullable(),
      stoppedAt: date.nullable(),
      lastPaidAt: date.nullable(),
    })
    .nullable()
    .default(null),
  mode: z.enum(['stub', 'disabled', 'robokassa']),
  testMode: z.boolean().default(false),
  configured: z.boolean().default(false),
  recurringAvailable: z.boolean().default(false),
  hostedCheckoutAvailable: z.boolean().default(false),
  extensionStartsAt: date.optional(),
  reminder: AccessReminder.nullable().default(null),
  grants: z.array(AccessGrant).default([]),
  plan: BillingPlan,
  state: z.enum(['STAFF', 'LEGACY', 'TRIAL', 'ACTIVE', 'EXPIRED', 'TERMINATED']),
  access: z.boolean(),
  trialStartedAt: date.nullable(),
  trialEndsAt: date.nullable(),
  accessUntil: date.nullable(),
  welcomeSeen: z.boolean(),
  autoRenew: z.boolean(),
  nextPaymentAt: date.nullable(),
  card: z
    .object({ id: z.string(), brand: z.string(), last4: z.string(), simulated: z.boolean() })
    .nullable(),
  orders: z.array(BillingOrder),
  refunds: z.array(BillingRefund),
  notices: z.array(
    z.object({ id: z.string(), kind: z.string(), text: z.string(), createdAt: date }),
  ),
});
export type Billing = z.infer<typeof BillingResponse>;
export function canBuyPeriod(state: Billing['state']) {
  return state === 'TRIAL' || state === 'EXPIRED' || state === 'TERMINATED';
}
export const BillingRequest = z.object({ requestId: z.string().uuid() }).strict();
export const RobokassaInboxFilter = z
  .object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    status: z.enum(['UNMATCHED', 'IGNORED', 'APPLIED']).optional(),
  })
  .strict();
export const RobokassaInboxResponse = z.object({
  rows: z.array(
    z.object({
      id: z.string().uuid(),
      shop: z.string(),
      opKey: z.string(),
      invoiceId: z.string(),
      state: z.string(),
      amount: z.number().int(),
      paymentMethod: z.string(),
      providerAt: date,
      receivedAt: date,
      status: z.enum(['UNMATCHED', 'IGNORED', 'APPLIED']),
      orderId: z.string().nullable(),
      source: z.string().default('RESULT2'),
      resolution: z.string().nullable().default(null),
    }),
  ),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
});
export const HostedEmailCode = z.object({ code: z.string().regex(/^\d{6}$/) }).strict();
export const HostedCheckout = z
  .object({
    requestId: z.string().uuid(),
    legalVersion: z.literal(LEGAL_VERSION),
    accepted: z.literal(true),
    recurringConsent: z.literal(true),
  })
  .strict();
export const AdminAccessInput = BillingRequest.extend({
  days: z.number().int().min(1).max(3650),
  reason: z.string().trim().min(3).max(500),
}).strict();
export const CheckoutInput = BillingRequest.extend({
  planId: z.string(),
  legalVersion: z.literal(LEGAL_VERSION),
  accepted: z.literal(true),
  autoRenew: z.boolean(),
  recurringConsent: z.boolean(),
  email: z.string().email().max(254),
}).strict();
export const StubOutcome = z.object({ outcome: z.enum(['success', 'failure', 'cancel']) }).strict();
export const CardInput = BillingRequest.extend({
  accepted: z.literal(true),
  legalVersion: z.literal(LEGAL_VERSION),
}).strict();
export const RefundInput = BillingRequest.extend({
  orderId: z.string(),
  reason: z.enum(['duplicate', 'unauthorized', 'service_issue']),
  comment: z.string().trim().min(5).max(1500),
}).strict();
