import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isDevelopment } from '../config/env';

const MSG91_URL = 'https://control.msg91.com/api/v5/flow';
const TIMEOUT_MS = 10_000;

/** Sends one-time codes through MSG91. In development the code is only logged. */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  constructor(private readonly config: ConfigService) {}

  async sendOtp(phone: string, code: string): Promise<void> {
    const authkey = this.config.get<string>('MSG91_AUTH_KEY');
    const templateId = this.config.get<string>('MSG91_OTP_TEMPLATE_ID');
    if (!authkey || !templateId) {
      if (isDevelopment()) {
        this.logger.log(`[DEV OTP] ${phone}: ${code}`);
        return;
      }
      throw new ServiceUnavailableException('SMS codes are not set up on this server yet');
    }

    const response = await fetch(MSG91_URL, {
      method: 'POST',
      headers: { authkey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        template_id: templateId,
        recipients: [{ mobiles: phone.replace('+', ''), otp: code }],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch(() => null);
    if (!response?.ok) {
      this.logger.error(`MSG91 refused a code (status ${response?.status ?? 'no answer'})`);
      throw new ServiceUnavailableException('Could not send the code. Please try again');
    }
  }
}
