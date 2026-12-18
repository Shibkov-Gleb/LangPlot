import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { config } from './config.js';
import { ApiError } from './errors.js';
import { mailConfiguration } from './marketing-mail.js';

export const ROBOKASSA_PAY_URL = 'https://auth.robokassa.ru/Merchant/Index.aspx';
const RECURRING_URL = 'https://auth.robokassa.ru/Merchant/Recurring';
const STATE_URL = 'https://auth.robokassa.ru/Merchant/WebService/Service.asmx/OpStateExt';
const REFUND_URL = 'https://services.robokassa.ru/RefundService/Refund/';
export type RoboOrder = {
  id: string;
  invoiceId: number;
  providerInvoiceId?: string | null;
  amount: number;
  hours: number;
  email: string;
  autoRenew: boolean;
  providerTest: boolean;
  createdAt: Date;
  merchantLogin?: string | null;
};
export type RoboSettings = Pick<
  typeof config,
  | 'ROBOKASSA_MERCHANT_LOGIN'
  | 'ROBOKASSA_PASSWORD1'
  | 'ROBOKASSA_PASSWORD2'
  | 'ROBOKASSA_PASSWORD3'
  | 'ROBOKASSA_TEST_PASSWORD1'
  | 'ROBOKASSA_TEST_PASSWORD2'
  | 'ROBOKASSA_TEST_MODE'
  | 'ROBOKASSA_HASH'
  | 'WEB_ORIGIN'
>;
type HostedHealth = 'checking' | 'ready' | 'signature' | 'shop' | 'unavailable' | 'missing_email';
let hostedHealth: HostedHealth = 'checking';
export function hostedDiagnostics() {
  return hostedConfigured() ? hostedHealth : null;
}

// Keep provider requests off the browser path. A signed Result2 has no payer email.
// The status check never grants access and never triggers a charge.
export async function refreshHostedHealth(client = new RobokassaClient()) {
  if (!hostedConfigured()) return;
  try {
    const { db } = await import('./db.js');
    const shop = config.ROBOKASSA_MERCHANT_LOGIN;
    const latest = await db.robokassaNotification.findFirst({
      where: { shop, state: 'OK', source: { in: ['RESULT2', 'BOTH'] } },
      orderBy: { receivedAt: 'desc' },
      select: {
        invoiceId: true,
        opKey: true,
        recipientEmail: true,
        status: true,
        actorId: true,
        orderId: true,
        resolvedAt: true,
        resolution: true,
      },
    });
    // With no past notifications "invoice not found" also verifies the signature.
    const state = await client.stateByInvoice(latest?.invoiceId ?? '2147483647');
    if (latest && (!state || state.paymentId !== latest.opKey)) {
      hostedHealth = 'unavailable';
      return;
    }
    // A reconciled historical payment can predate the shop's correct ResultURL.
    // Keep its original notification intact. This exception is per operation.
    const reconciled =
      latest &&
      !latest.recipientEmail &&
      latest.status === 'APPLIED' &&
      latest.actorId &&
      latest.resolvedAt &&
      latest.resolution &&
      latest.orderId &&
      state?.status === 100 &&
      (await db.billingOrder.findFirst({
        where: {
          id: latest.orderId,
          merchantLogin: shop,
          provider: 'robokassa',
          providerTest: false,
          providerInvoiceId: latest.invoiceId,
          providerPaymentId: latest.opKey,
          amount: state.amount,
          status: 'SUCCEEDED',
          autoRenew: true,
          periodEnd: { not: null },
        },
        select: { id: true },
      }));
    const missingEmail =
      latest &&
      !latest.recipientEmail &&
      !reconciled &&
      !(await db.robokassaNotification.findFirst({
        where: { shop, source: 'BOTH', recipientEmail: { not: null }, status: 'APPLIED' },
        select: { id: true },
      }));
    hostedHealth = missingEmail ? 'missing_email' : 'ready';
  } catch (e) {
    hostedHealth =
      e instanceof Error && e.message === 'ROBOKASSA_STATE_SIGNATURE'
        ? 'signature'
        : e instanceof Error && e.message === 'ROBOKASSA_STATE_SHOP'
          ? 'shop'
          : 'unavailable';
  }
}

export function robokassaAvailability() {
  const test = config.ROBOKASSA_TEST_MODE === 'true';
  const credentials =
    !!config.ROBOKASSA_MERCHANT_LOGIN &&
    !!(test
      ? config.ROBOKASSA_TEST_PASSWORD1 && config.ROBOKASSA_TEST_PASSWORD2
      : config.ROBOKASSA_PASSWORD1 && config.ROBOKASSA_PASSWORD2 && config.ROBOKASSA_PASSWORD3);
  const ready =
    config.BILLING_MODE === 'robokassa' &&
    config.ROBOKASSA_SUBSCRIPTIONS_MODE !== 'hosted' &&
    credentials &&
    (test || (config.PAYMENTS_ENABLED === 'true' && config.ROBOKASSA_FISCAL_READY === 'true'));
  return {
    mode: config.BILLING_MODE,
    testMode: config.BILLING_MODE === 'stub' || test,
    configured:
      config.BILLING_MODE === 'stub' ||
      ready ||
      (hostedConfigured() && (hostedHealth === 'ready' || hostedHealth === 'missing_email')),
    hostedCheckoutAvailable: hostedSetupReady(),
    // This flag controls the merchant scheduler only. Hosted renewals run at Robokassa.
    recurringAvailable:
      config.BILLING_MODE === 'stub' ||
      (ready &&
        !test &&
        config.ROBOKASSA_SUBSCRIPTIONS_MODE === 'merchant' &&
        config.ROBOKASSA_RECURRING_ENABLED === 'true'),
    subscriptionsMode: config.ROBOKASSA_SUBSCRIPTIONS_MODE,
  };
}
export function hostedSetupReady() {
  return hostedConfigured() && hostedHealth === 'ready';
}
function hostedConfigured() {
  return (
    config.BILLING_MODE === 'robokassa' &&
    config.ROBOKASSA_SUBSCRIPTIONS_MODE === 'hosted' &&
    config.ROBOKASSA_TEST_MODE === 'false' &&
    config.PAYMENTS_ENABLED === 'true' &&
    config.ROBOKASSA_FISCAL_READY === 'true' &&
    !!config.ROBOKASSA_SUBSCRIPTION_ID &&
    !!config.ROBOKASSA_MERCHANT_LOGIN &&
    !!config.ROBOKASSA_PASSWORD1 &&
    !!config.ROBOKASSA_PASSWORD2 &&
    !!config.ROBOKASSA_PASSWORD3 &&
    mailConfiguration('billing').configured
  );
}
export function hostedPaymentUrl() {
  if (!hostedSetupReady())
    throw new ApiError(
      503,
      'HOSTED_SUBSCRIPTIONS_SETUP',
      'Настройка подписок Robokassa ещё не завершена.',
    );
  return (
    'https://auth.robokassa.ru/RecurringSubscriptionPage/Subscription/Subscribe?SubscriptionId=' +
    config.ROBOKASSA_SUBSCRIPTION_ID
  );
}
export function requireRobokassaReady() {
  if (config.BILLING_MODE !== 'robokassa' || !robokassaAvailability().configured)
    throw new ApiError(
      503,
      'ROBOKASSA_NOT_READY',
      'Оплата временно недоступна. Настройки платёжной системы ещё не завершены.',
    );
}
export function amountInKopeks(value: string) {
  if (!/^\d{1,9}(?:\.\d{1,6})?$/.test(value))
    throw new ApiError(400, 'INVALID_PAYMENT_AMOUNT', 'Некорректная сумма платежа.');
  const [whole, fraction = ''] = value.split('.');
  if (fraction.slice(2).replaceAll('0', ''))
    throw new ApiError(400, 'INVALID_PAYMENT_AMOUNT', 'Сумма должна соответствовать копейкам.');
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0').slice(0, 2));
  if (!Number.isSafeInteger(result) || result <= 0)
    throw new ApiError(400, 'INVALID_PAYMENT_AMOUNT', 'Некорректная сумма платежа.');
  return result;
}
export const paymentDescription = (hours: number) =>
  `LangPlot: доступ к языковой практике на ${hours / 24} суток`;
export function receipt(order: Pick<RoboOrder, 'hours' | 'amount'>) {
  return {
    items: [
      {
        name: paymentDescription(order.hours),
        quantity: 1,
        sum: order.amount / 100,
        payment_method: 'full_payment',
        payment_object: 'service',
        tax: 'none',
      },
    ],
  };
}
export class RobokassaClient {
  constructor(
    private readonly settings: RoboSettings = config,
    private readonly transport: typeof fetch = fetch,
  ) {}
  private password(which: 1 | 2, test: boolean) {
    const key = test
      ? which === 1
        ? this.settings.ROBOKASSA_TEST_PASSWORD1
        : this.settings.ROBOKASSA_TEST_PASSWORD2
      : which === 1
        ? this.settings.ROBOKASSA_PASSWORD1
        : this.settings.ROBOKASSA_PASSWORD2;
    if (!key || !this.settings.ROBOKASSA_MERCHANT_LOGIN)
      throw new ApiError(503, 'ROBOKASSA_KEYS_MISSING', 'Платёжная система не настроена.');
    return key;
  }
  hash(value: string) {
    return createHash(this.settings.ROBOKASSA_HASH.toLowerCase())
      .update(value, 'utf8')
      .digest('hex');
  }
  fields(order: RoboOrder, parentInvoice?: string) {
    this.assertMerchant(order);
    const sum = (order.amount / 100).toFixed(2),
      encoded = encodeURIComponent(JSON.stringify(receipt(order)));
    const env = order.providerTest ? 'test' : 'live';
    const fields: Record<string, string> = {
      MerchantLogin: this.settings.ROBOKASSA_MERCHANT_LOGIN,
      OutSum: sum,
      InvId: String(order.invoiceId),
      Description: paymentDescription(order.hours),
      Receipt: encoded,
      Email: order.email,
      Culture: 'ru',
      Encoding: 'utf-8',
      IsWithoutFreeSale: 'true',
      Shp_env: env,
      Shp_order: order.id,
    };
    const parts = [fields.MerchantLogin!, sum, fields.InvId!, encoded];
    if (parentInvoice) {
      fields.PreviousInvoiceID = parentInvoice;
      fields.InvoiceID = fields.InvId!;
      delete fields.InvId;
    } else {
      fields.SuccessUrl2 = this.settings.WEB_ORIGIN + '/api/billing/robokassa/success';
      fields.SuccessUrl2Method = 'GET';
      fields.FailUrl2 = this.settings.WEB_ORIGIN + '/api/billing/robokassa/fail';
      fields.FailUrl2Method = 'GET';
      parts.push(fields.SuccessUrl2, 'GET', fields.FailUrl2, 'GET');
      fields.ExpirationDate = new Date(order.createdAt.getTime() + 15 * 60000).toISOString();
      if (order.autoRenew) {
        fields.Recurring = 'true';
        fields.IncCurrLabel = 'BankCard';
      }
    }
    if (order.providerTest) fields.IsTest = '1';
    parts.push(this.password(1, order.providerTest), 'Shp_env=' + env, 'Shp_order=' + order.id);
    fields.SignatureValue = this.hash(parts.join(':'));
    return fields;
  }
  verify(body: unknown, order: RoboOrder) {
    this.assertMerchant(order);
    const data = z.record(z.string().max(4096)).parse(body);
    if (
      Object.keys(data).some((k) => k.startsWith('Shp_') && !['Shp_order', 'Shp_env'].includes(k))
    )
      throw new ApiError(400, 'PAYMENT_METADATA_INVALID', 'Неизвестные параметры платежа.');
    if (
      data.InvId !== String(order.invoiceId) ||
      data.Shp_order !== order.id ||
      data.Shp_env !== (order.providerTest ? 'test' : 'live')
    )
      throw new ApiError(400, 'PAYMENT_METADATA_INVALID', 'Заказ не соответствует уведомлению.');
    if (!data.OutSum || amountInKopeks(data.OutSum) !== order.amount)
      throw new ApiError(400, 'PAYMENT_AMOUNT_MISMATCH', 'Сумма не совпадает с заказом.');
    const expected = this.hash(
      [
        data.OutSum,
        data.InvId,
        this.password(2, order.providerTest),
        'Shp_env=' + data.Shp_env,
        'Shp_order=' + data.Shp_order,
      ].join(':'),
    );
    const supplied = data.SignatureValue?.toLowerCase() ?? '';
    if (
      !/^[a-f0-9]+$/.test(supplied) ||
      supplied.length !== expected.length ||
      !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))
    )
      throw new ApiError(400, 'PAYMENT_SIGNATURE_INVALID', 'Подпись платежа недействительна.');
    return data;
  }
  private async request(url: string, init?: RequestInit) {
    let response: Response;
    try {
      response = await this.transport(url, {
        ...init,
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new Error('ROBOKASSA_RESULT_UNKNOWN');
    }
    if (!response.ok) throw new Error('ROBOKASSA_HTTP_' + response.status);
    const text = await response.text();
    if (text.length > 128000) throw new Error('ROBOKASSA_RESPONSE_TOO_LARGE');
    return text;
  }
  async recurring(order: RoboOrder, parentInvoice: string) {
    const response = await this.request(RECURRING_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(this.fields(order, parentInvoice)),
    });
    if (response.trim() !== 'OK' + order.invoiceId)
      throw new Error('ROBOKASSA_RECURRING_UNCONFIRMED');
    // This acknowledges creation only. ResultURL/OpStateExt must confirm the funds.
  }
  async state(order: RoboOrder) {
    this.assertMerchant(order);
    if (order.providerTest) return null; // OpStateExt does not support sandbox operations.
    return this.stateByInvoice(order.providerInvoiceId ?? String(order.invoiceId));
  }
  async stateByInvoice(invoiceId: string) {
    if (!/^[1-9]\d{0,19}$/.test(invoiceId))
      throw new ApiError(400, 'INVALID_INVOICE', 'Некорректный номер счёта.');
    const url = new URL(STATE_URL);
    url.search = new URLSearchParams({
      MerchantLogin: this.settings.ROBOKASSA_MERCHANT_LOGIN,
      InvoiceID: invoiceId,
      Signature: this.hash(
        `${this.settings.ROBOKASSA_MERCHANT_LOGIN}:${invoiceId}:${this.password(2, false)}`,
      ),
    }).toString();
    const body = await this.request(url.href);
    if (/<!DOCTYPE|<!ENTITY/i.test(body)) throw new Error('ROBOKASSA_XML_INVALID');
    const section = (name: string, source = body) =>
      new RegExp(`<(?:\\w+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:\\w+:)?${name}>`).exec(
        source,
      )?.[1] ?? '';
    const result = section('Code', section('Result'));
    if (result === '3') return null;
    if (result === '1') throw new Error('ROBOKASSA_STATE_SIGNATURE');
    if (result === '2') throw new Error('ROBOKASSA_STATE_SHOP');
    if (result !== '0') throw new Error('ROBOKASSA_STATE_ERROR');
    const info = section('Info');
    const sum = section('OutSum', info);
    return {
      status: Number(section('Code', section('State'))),
      amount: sum && Number(sum) > 0 ? amountInKopeks(sum) : 0,
      paymentId: section('OpKey', info),
      method: section('Code', section('PaymentMethod', info)),
      paidAt: section('StateDate', section('State')),
    };
  }
  async refund(order: RoboOrder, opKey: string, amount: number) {
    this.assertMerchant(order);
    if (order.providerTest) throw new Error('ROBOKASSA_TEST_REFUND_UNSUPPORTED');
    if (!this.settings.ROBOKASSA_PASSWORD3) throw new Error('ROBOKASSA_REFUND_KEY_MISSING');
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({
        OpKey: opKey,
        ...(amount !== order.amount ? { RefundSum: amount / 100 } : {}),
        InvoiceItems: [
          {
            Name: paymentDescription(order.hours),
            Quantity: 1,
            Cost: amount / 100,
            Tax: 'none',
            PaymentMethod: 'full_payment',
            PaymentObject: 'service',
          },
        ],
      }),
    ).toString('base64url');
    const token = header + '.' + payload;
    const jwt =
      token +
      '.' +
      createHmac('sha256', this.settings.ROBOKASSA_PASSWORD3).update(token).digest('base64url');
    const data = JSON.parse(
      await this.request(REFUND_URL + 'Create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/jwt' },
        body: jwt,
      }),
    );
    return z.object({ success: z.boolean(), requestId: z.string().uuid().nullable() }).parse(data);
  }
  async refundState(requestId: string) {
    const data = JSON.parse(
      await this.request(REFUND_URL + 'GetState?id=' + encodeURIComponent(requestId)),
    );
    return z
      .object({
        requestId: z.string().uuid(),
        amount: z.number().nonnegative(),
        label: z.enum(['finished', 'processing', 'canceled']),
      })
      .parse(data);
  }
  private assertMerchant(order: RoboOrder) {
    if (order.merchantLogin && order.merchantLogin !== this.settings.ROBOKASSA_MERCHANT_LOGIN)
      throw new ApiError(
        503,
        'ROBOKASSA_SHOP_CHANGED',
        'Реквизиты магазина изменились. Обратитесь в поддержку.',
      );
  }
}
