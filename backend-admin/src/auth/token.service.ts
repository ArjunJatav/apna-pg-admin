import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { User, UserStatus } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import { JwtUserPayload } from '../common/decorators/auth.metadata';
import { DAY_MS } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';

const SHORT_SESSION_DAYS = 7;
const IMPERSONATION_TTL = '15m';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class TokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async issue(user: Pick<User, 'id' | 'role'>, isLong: boolean): Promise<TokenPair> {
    const refreshToken = randomBytes(48).toString('hex');
    const days = isLong ? Number(this.config.get('JWT_REFRESH_TTL_DAYS', 30)) : SHORT_SESSION_DAYS;
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        isLong,
        expiresAt: new Date(Date.now() + days * DAY_MS),
      },
    });
    const accessToken = await this.signAccess(
      { userId: user.id, role: user.role },
      this.config.get<string>('JWT_ACCESS_TTL', '15m'),
    );
    return { accessToken, refreshToken };
  }

  /** Swaps a refresh token for a new pair. Each token works once. */
  async rotate(refreshToken: string): Promise<TokenPair> {
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(refreshToken) },
      include: { user: true },
    });
    const { count } = await this.prisma.refreshToken.updateMany({
      where: {
        id: existing?.id,
        tokenHash: hashToken(refreshToken),
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { revokedAt: new Date() },
    });
    if (!existing || count === 0) {
      throw new UnauthorizedException('Your session has expired. Please sign in again');
    }
    if (existing.user.deletedAt || existing.user.status === UserStatus.suspended) {
      throw new UnauthorizedException('This account is no longer active');
    }
    return this.issue(existing.user, existing.isLong);
  }

  async revoke(refreshToken: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAll(userId: string): Promise<number> {
    const { count } = await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return count;
  }

  /** A short, read-only session for a super admin helping an owner. */
  issueImpersonation(owner: Pick<User, 'id' | 'role'>): Promise<string> {
    return this.signAccess(
      { userId: owner.id, role: owner.role, isImpersonated: true },
      IMPERSONATION_TTL,
    );
  }

  private signAccess(payload: JwtUserPayload, expiresIn: string): Promise<string> {
    return this.jwtService.signAsync(payload, {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: expiresIn as JwtSignOptions['expiresIn'],
    });
  }
}
