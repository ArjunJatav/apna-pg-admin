import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { OtpPurpose, User, UserRole, UserStatus } from '@prisma/client';
import { conflict, invalidFields } from '../common/utils/errors.util';
import { hashPassword, verifyPassword } from '../common/utils/password.util';
import { normalizeIndianPhone } from '../common/utils/phone.util';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { presentUser } from '../users/users.presenter';
import {
  ChangePasswordDto,
  LoginDto,
  OnboardingDto,
  OtpLoginDto,
  RegisterOwnerDto,
  ResetPasswordDto,
  UpdateProfileDto,
} from './auth.dto';
import { OtpService } from './otp.service';
import { TokenService } from './token.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly otp: OtpService,
    private readonly tokens: TokenService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  /** Signs in by phone. A new number gets an account with no role yet. */
  async loginWithOtp({ phone, code }: OtpLoginDto) {
    await this.otp.consume(await this.otp.check(phone, OtpPurpose.login, code));
    const user = await this.prisma.user.upsert({ where: { phone }, update: {}, create: { phone } });
    this.assertUsable(user);
    if (user.role === UserRole.tenant) await this.linkTenancies(user);
    return this.startSession(user, true);
  }

  /** Web sign-up for owners. The phone is proved with a code. */
  async register(dto: RegisterOwnerDto) {
    const otpId = await this.otp.check(dto.phone, OtpPurpose.verify, dto.otpCode);
    const email = dto.email.toLowerCase();
    const taken = await this.prisma.user.findMany({
      where: { OR: [{ phone: dto.phone }, { email }] },
      select: { phone: true },
    });
    if (taken.some((u) => u.phone === dto.phone)) {
      throw conflict('PHONE_TAKEN', 'This mobile number already has an account', {
        phone: 'Already registered. Use "Forgot password" to set a password',
      });
    }
    if (taken.length > 0) {
      throw conflict('EMAIL_TAKEN', 'This email already has an account', {
        email: 'Email is already registered',
      });
    }

    await this.otp.consume(otpId);
    const user = await this.prisma.user.create({
      data: {
        name: dto.name,
        organization: dto.organization,
        email,
        phone: dto.phone,
        passwordHash: await hashPassword(dto.password),
        role: UserRole.owner,
      },
    });
    await this.subscriptions.startFreePlan(user.id);
    return this.startSession(user, true);
  }

  /** Password sign-in, used by the owner web panel. */
  async login({ identifier, password, rememberMe = false }: LoginDto) {
    const phone = normalizeIndianPhone(identifier);
    const user = await this.prisma.user.findUnique({
      where: phone ? { phone } : { email: identifier.toLowerCase() },
    });
    if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
      throw new UnauthorizedException('Wrong email, mobile number or password');
    }
    this.assertUsable(user);
    if (user.role !== UserRole.owner) {
      throw new ForbiddenException('This panel is for PG owners. Please use the Apna PG app');
    }
    return this.startSession(user, rememberMe);
  }

  async resetPassword({ phone, code, newPassword }: ResetPasswordDto): Promise<void> {
    await this.otp.consume(await this.otp.check(phone, OtpPurpose.reset, code));
    const user = await this.prisma.user.update({
      where: { phone },
      data: { passwordHash: await hashPassword(newPassword) },
    });
    await this.tokens.revokeAll(user.id);
  }

  /** Signs out every device; the caller has to sign in again. */
  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.getUser(userId);
    if (!user.passwordHash || !(await verifyPassword(dto.currentPassword, user.passwordHash))) {
      throw invalidFields({ currentPassword: 'Current password is not right' });
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(dto.newPassword) },
    });
    await this.tokens.revokeAll(userId);
  }

  /** First sign-in on the app: name and role. A role is chosen once. */
  async completeOnboarding(userId: string, dto: OnboardingDto) {
    const { count } = await this.prisma.user.updateMany({
      where: { id: userId, role: null },
      data: { name: dto.name, role: dto.role, upiId: dto.upiId ?? null },
    });
    if (count === 0) throw conflict('ROLE_ALREADY_SET', 'Your account type is already set');

    const user = await this.getUser(userId);
    if (user.role === UserRole.owner) await this.subscriptions.startFreePlan(user.id);
    else await this.linkTenancies(user);
    // The role lives in the access token, so a new session is needed.
    return this.startSession(user, true);
  }

  async me(userId: string) {
    return presentUser(await this.getUser(userId));
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const email = dto.email?.toLowerCase();
    if (email) {
      const other = await this.prisma.user.findUnique({ where: { email } });
      if (other && other.id !== userId) {
        throw conflict('EMAIL_TAKEN', 'This email already has an account', {
          email: 'Email is already registered',
        });
      }
    }
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { ...dto, ...(dto.email === undefined ? {} : { email: email ?? null }) },
    });
    return presentUser(user);
  }

  private async startSession(user: User, isLong: boolean) {
    return { user: presentUser(user), ...(await this.tokens.issue(user, isLong)) };
  }

  private assertUsable(user: User): void {
    if (user.deletedAt) throw new UnauthorizedException('This account was closed');
    if (user.status === UserStatus.suspended) {
      throw new ForbiddenException('This account is suspended. Please contact Apna PG support');
    }
  }

  private async getUser(id: string): Promise<User> {
    const user = await this.prisma.user.findFirst({ where: { id, deletedAt: null } });
    if (!user) throw new NotFoundException('Account not found');
    return user;
  }

  /** Connects stays an owner added earlier to the tenant's verified number. */
  private async linkTenancies(user: User): Promise<void> {
    await this.prisma.tenant.updateMany({
      where: { phone: user.phone, userId: null },
      data: { userId: user.id },
    });
  }
}
