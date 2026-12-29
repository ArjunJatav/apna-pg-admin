import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';

const ORDERS_URL = 'https://api.razorpay.com/v1/orders';
const TIMEOUT_MS = 15_000;

function hmacMatches(payload: string | Buffer, secret: string, signature: string): boolean {
  const expected = Buffer.from(createHmac('sha256', secret).update(payload).digest('hex'));
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

@Injectable()
export class RazorpayClient {
  private readonly logger = new Logger(RazorpayClient.name);

  constructor(private readonly config: ConfigService) {}

  get isConfigured(): boolean {
    return Boolean(this.config.get('RAZORPAY_KEY_ID') && this.config.get('RAZORPAY_KEY_SECRET'));
  }

  /** Creates an order and returns what the checkout screen needs. */
  async createOrder(amountInRupees: number, receipt: string) {
    const { keyId, keySecret } = this.keys();
    const response = await fetch(ORDERS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amount: amountInRupees * 100, currency: 'INR', receipt }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch(() => null);
    if (!response?.ok) {
      this.logger.error(`Razorpay refused an order (status ${response?.status ?? 'no answer'})`);
      throw new ServiceUnavailableException('Could not start the payment. Please try again');
    }
    const order = (await response.json()) as { id: string };
    return { orderId: order.id, keyId };
  }

  isCheckoutSignatureValid(orderId: string, paymentId: string, signature: string): boolean {
    return hmacMatches(`${orderId}|${paymentId}`, this.keys().keySecret, signature);
  }

  isWebhookSignatureValid(rawBody: Buffer, signature: string): boolean {
    const secret = this.config.get<string>('RAZORPAY_WEBHOOK_SECRET');
    return Boolean(secret) && hmacMatches(rawBody, secret as string, signature);
  }

  private keys() {
    const keyId = this.config.get<string>('RAZORPAY_KEY_ID');
    const keySecret = this.config.get<string>('RAZORPAY_KEY_SECRET');
    if (!keyId || !keySecret) {
      throw new ServiceUnavailableException({
        code: 'PAYMENTS_NOT_CONFIGURED',
        message: 'Online payments are not set up yet',
      });
    }
    return { keyId, keySecret };
  }
}
