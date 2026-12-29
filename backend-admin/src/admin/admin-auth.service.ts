import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AdminRole, AdminUser } from '@prisma/client';
import { authenticator } from 'otplib';
import { AuditService } from '../audit/audit.service';
import { JwtAdminPayload } from '../common/decorators/auth.metadata';
import { conflict, replaceDuplicate } from '../common/utils/errors.util';
import { hashPassword, verifyPassword } from '../common/utils/password.util';
import { isDevelopment } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { AdminLoginDto, CreateAdminDto } from './admin.dto';

const SESSION_TTL = '8h';
const DEV_TOTP_CODE = '000000';
const APP_NAME = 'Apna PG';

const ADMIN_FIELDS = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
};

/** Admin accounts: signing in with 2FA, and adding or removing people. */
@Injectable()
export class AdminAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async login({ email, password, totpCode }: AdminLoginDto) {
    const admin = await this.prisma.adminUser.findUnique({ where: { email: email.toLowerCase() } });
    const isValid =
      admin?.isActive === true &&
      (await verifyPassword(password, admin.passwordHash)) &&
      this.isTotpValid(totpCode, admin.totpSecret);
    // One message for every failure, so it does not reveal which part was wrong.
    if (!isValid) throw new UnauthorizedException('Wrong email, password or 2FA code');

    await this.prisma.adminUser.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });
    await this.audit.log({
      actorAdminId: admin.id,
      action: 'admin.login',
      entity: 'admin',
      entityId: admin.id,
      summary: `${admin.name} signed in`,
    });
    const payload: JwtAdminPayload = { adminId: admin.id, email: admin.email, role: admin.role };
    return {
      admin: this.present(admin),
      accessToken: await this.jwtService.signAsync(payload, {
        secret: this.config.getOrThrow<string>('JWT_ADMIN_SECRET'),
        expiresIn: SESSION_TTL,
      }),
    };
  }

  async me(id: string) {
    return this.present(await this.prisma.adminUser.findUniqueOrThrow({ where: { id } }));
  }

  list() {
    return this.prisma.adminUser.findMany({
      select: ADMIN_FIELDS,
      orderBy: { createdAt: 'asc' },
    });
  }

  /** The 2FA key is returned here once and never again. */
  async create(actorId: string, dto: CreateAdminDto) {
    const totpSecret = authenticator.generateSecret();
    const email = dto.email.toLowerCase();
    const admin = await this.prisma.adminUser
      .create({
        data: {
          name: dto.name,
          email,
          role: dto.role,
          passwordHash: await hashPassword(dto.password),
          totpSecret,
        },
        select: ADMIN_FIELDS,
      })
      .catch(
        replaceDuplicate(
          conflict('EMAIL_TAKEN', 'An admin with this email exists', { email: 'Already used' }),
        ),
      );
    await this.audit.log({
      actorAdminId: actorId,
      action: 'admin.create',
      entity: 'admin',
      entityId: admin.id,
      summary: `Added admin ${admin.name}`,
    });
    return {
      admin,
      totpSecret,
      totpUri: authenticator.keyuri(email, APP_NAME, totpSecret),
    };
  }

  async setActive(actorId: string, id: string, isActive: boolean) {
    if (id === actorId && !isActive) {
      throw conflict('OWN_ACCOUNT', 'You cannot switch off your own account');
    }
    const admin = await this.prisma.adminUser.update({
      where: { id },
      data: { isActive },
      select: ADMIN_FIELDS,
    });
    await this.audit.log({
      actorAdminId: actorId,
      action: isActive ? 'admin.enable' : 'admin.disable',
      entity: 'admin',
      entityId: id,
      summary: `${isActive ? 'Switched on' : 'Switched off'} admin ${admin.name}`,
    });
    return admin;
  }

  private isTotpValid(code: string, secret: string): boolean {
    const isBypass =
      isDevelopment() &&
      this.config.get('ALLOW_DEV_TOTP_BYPASS') === 'true' &&
      code === DEV_TOTP_CODE;
    return isBypass || authenticator.check(code, secret);
  }

  private present({ id, name, email, role }: AdminUser): {
    id: string;
    name: string;
    email: string;
    role: AdminRole;
  } {
    return { id, name, email, role };
  }
}
