import { ApiError } from './errors.js';
export interface BillingGateway {
  readonly kind: 'stub' | 'robokassa';
  checkout(orderId: string): Promise<{ url: string }>;
  recurring(orderId: string, token: string): Promise<{ paymentId: string }>;
  refund(refundId: string, paymentId: string, amount: number): Promise<{ refundId: string }>;
  revoke(token: string): Promise<void>;
  verifyNotification(
    body: unknown,
  ): Promise<{ orderId: string; paymentId: string; amount: number }>;
}
export class StubBillingGateway implements BillingGateway {
  readonly kind = 'stub';
  async checkout(orderId: string) {
    return { url: '/dashboard/subscription?order=' + encodeURIComponent(orderId) };
  }
  async recurring(orderId: string, _token: string) {
    return { paymentId: 'stub:' + orderId };
  }
  async refund(refundId: string, _paymentId: string, _amount: number) {
    return { refundId: 'stub:' + refundId };
  }
  async revoke(_token: string) {}
  async verifyNotification(_body: unknown): Promise<never> {
    throw new ApiError(
      503,
      'PAYMENT_PROVIDER_NOT_CONFIGURED',
      'Внешние платёжные уведомления пока не принимаются.',
    );
  }
}
// No endpoint, credentials or network calls until the real adapter is commissioned.
export class RobokassaBillingGateway implements BillingGateway {
  readonly kind = 'robokassa';
  private unavailable(): never {
    throw new ApiError(503, 'PAYMENT_PROVIDER_NOT_CONFIGURED', 'Robokassa пока не подключена.');
  }
  async checkout(_orderId: string): Promise<never> {
    return this.unavailable();
  }
  async recurring(_orderId: string, _token: string): Promise<never> {
    return this.unavailable();
  }
  async refund(_refundId: string, _paymentId: string, _amount: number): Promise<never> {
    return this.unavailable();
  }
  async revoke(_token: string): Promise<never> {
    return this.unavailable();
  }
  async verifyNotification(_body: unknown): Promise<never> {
    return this.unavailable();
  }
}
