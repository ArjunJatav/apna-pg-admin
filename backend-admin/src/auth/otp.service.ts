import { HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { OtpPurpose } from '@prisma/client';
import { createHash, randomInt } from 'crypto';
import { authRateLimit, isDevelopment } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { SmsService } from '../sms/sms.service';

const EXPIRES_IN_SECONDS = 300;
const MAX_ATTEMPTS = 5;
const SEND_WINDOW_MS = 15 * 60 * 1000;

const hashCode = (phone: string, code: string) =>
  createHash('sha256').update(`${phone}:${code}`).digest('hex');

@Injectable()
export class OtpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sms: SmsService,
  ) {}

  async send(phone: string, purpose: OtpPurpose) {
    // Limits codes per number, on top of the per-address limit on the route.
    const recent = await this.prisma.otpCode.count({
      where: { phone, createdAt: { gt: new Date(Date.now() - SEND_WINDOW_MS) } },
    });
    if (recent >= authRateLimit()) {
      throw new HttpException('Too many codes requested', HttpStatus.TOO_MANY_REQUESTS);
    }

    // A reset for an unknown number looks the same from outside, but sends nothing.
    const isKnown =
      purpose !== OtpPurpose.reset ||
      (await this.prisma.user.count({ where: { phone, deletedAt: null } })) > 0;
    if (!isKnown) return { expiresIn: EXPIRES_IN_SECONDS };

    const code = randomInt(100_000, 1_000_000).toString();
    await this.prisma.otpCode.create({
      data: {
        phone,
        purpose,
        codeHash: hashCode(phone, code),
        expiresAt: new Date(Date.now() + EXPIRES_IN_SECONDS * 1000),
      },
    });
    await this.sms.sendOtp(phone, code);

    return { expiresIn: EXPIRES_IN_SECONDS, ...(isDevelopment() ? { devCode: code } : {}) };
  }

  /** Checks a code without using it up, and returns its id for `consume`. */
  async check(phone: string, purpose: OtpPurpose, code: string): Promise<string> {
    const latest = await this.prisma.otpCode.findFirst({
      where: { phone, purpose, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!latest || latest.expiresAt < new Date()) {
      throw new UnauthorizedException('This code has expired. Request a new one');
    }
    // Counting the attempt first means parallel guesses cannot pass the limit.
    const { count } = await this.prisma.otpCode.updateMany({
      where: { id: latest.id, attempts: { lt: MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    if (count === 0) {
      throw new UnauthorizedException('Too many wrong codes. Request a new one');
    }
    if (latest.codeHash !== hashCode(phone, code)) {
      throw new UnauthorizedException('That code is not right');
    }
    return latest.id;
  }

  /** Marks a checked code as used; only one caller can succeed. */
  async consume(id: string): Promise<void> {
    const { count } = await this.prisma.otpCode.updateMany({
      where: { id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (count === 0) throw new UnauthorizedException('This code was already used');
  }
}
