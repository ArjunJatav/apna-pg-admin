import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationKind, Prisma, PropertyStatus, UserRole, UserStatus } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { TokenService } from '../auth/token.service';
import { conflict } from '../common/utils/errors.util';
import { CURRENT_STAY } from '../inventory/inventory.presenter';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { ListUsersQuery, UpdateKycDto } from './admin.dto';

const PAGE_SIZE = 50;

const USER_FIELDS = {
  id: true,
  name: true,
  phone: true,
  email: true,
  role: true,
  organization: true,
  status: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

/** What a super admin can do with owners, tenants and their properties. */
@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  async list({ search, role, status, page = 1, limit = PAGE_SIZE }: ListUsersQuery) {
    const contains = { contains: search, mode: 'insensitive' as const };
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      role,
      status,
      ...(search ? { OR: [{ name: contains }, { phone: contains }, { email: contains }] } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: USER_FIELDS,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async setStatus(adminId: string, id: string, status: UserStatus) {
    await this.requireUser(id);
    const user = await this.prisma.user.update({
      where: { id },
      data: { status },
      select: USER_FIELDS,
    });
    const isSuspended = status === UserStatus.suspended;
    if (isSuspended) await this.tokens.revokeAll(id);
    await this.logUser(adminId, user, isSuspended ? 'suspend' : 'reactivate', status);
    return user;
  }

  async revokeSessions(adminId: string, id: string) {
    const user = await this.requireUser(id);
    const revoked = await this.tokens.revokeAll(id);
    await this.logUser(adminId, user, 'revoke_sessions', 'signed out everywhere');
    return { revoked };
  }

  /** Everything held about one person, for a data request. */
  async export(adminId: string, id: string) {
    const user = await this.requireUser(id);
    const [properties, stays, subscription, payments, tickets] = await Promise.all([
      this.prisma.property.findMany({ where: { ownerId: id } }),
      this.prisma.tenant.findMany({
        where: { userId: id },
        include: { invoices: { include: { payments: true } }, deposits: true, complaints: true },
      }),
      this.prisma.ownerSubscription.findUnique({ where: { ownerId: id }, include: { plan: true } }),
      this.prisma.subscriptionPayment.findMany({ where: { ownerId: id } }),
      this.prisma.supportTicket.findMany({ where: { userId: id } }),
    ]);
    await this.logUser(adminId, user, 'export', 'data exported');
    return { user, properties, stays, subscription, payments, tickets };
  }

  /**
   * Closes an account. Personal details are removed and the phone number can be
   * used again; bills and payments stay, because owners need them.
   */
  async delete(adminId: string, id: string): Promise<void> {
    const user = await this.requireUser(id);
    const tenants = await this.prisma.tenant.count({
      where: { property: { ownerId: id }, ...CURRENT_STAY },
    });
    if (tenants > 0) {
      throw conflict('OWNER_HAS_TENANTS', `This owner still has ${tenants} current tenants`);
    }
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: {
          name: 'Deleted user',
          email: null,
          phone: `deleted-${id}`,
          passwordHash: null,
          organization: null,
          upiId: null,
          deletedAt: new Date(),
        },
      }),
      this.prisma.property.updateMany({
        where: { ownerId: id },
        data: { status: PropertyStatus.archived },
      }),
      this.prisma.tenant.updateMany({ where: { userId: id }, data: { userId: null } }),
      this.prisma.notification.deleteMany({ where: { userId: id } }),
      this.prisma.refreshToken.deleteMany({ where: { userId: id } }),
      this.prisma.otpCode.deleteMany({ where: { phone: user.phone } }),
    ]);
    await this.audit.log({
      actorAdminId: adminId,
      action: 'user.delete',
      entity: 'user',
      entityId: id,
      summary: `Deleted a ${user.role ?? 'new'} account`,
    });
  }

  /** A 15-minute, read-only session, to see what the owner sees. */
  async impersonate(adminId: string, id: string) {
    const user = await this.requireUser(id);
    if (user.role !== UserRole.owner) {
      throw conflict('NOT_AN_OWNER', 'Only owner accounts can be opened');
    }
    await this.logUser(adminId, user, 'impersonate', 'account opened, read-only');
    return { accessToken: await this.tokens.issueImpersonation(user), user };
  }

  async setPropertyStatus(adminId: string, id: string, status: PropertyStatus) {
    const property = await this.prisma.property.update({ where: { id }, data: { status } });
    await this.audit.log({
      actorAdminId: adminId,
      propertyId: id,
      action: `property.${status}`,
      entity: 'property',
      entityId: id,
      summary: `Apna PG ${status === PropertyStatus.archived ? 'archived' : 'restored'} ${property.name}`,
    });
    await this.notifications.notify([property.ownerId], {
      kind: NotificationKind.system,
      title: `Property ${status === PropertyStatus.archived ? 'archived' : 'restored'}`,
      body: `Apna PG support ${status === PropertyStatus.archived ? 'archived' : 'restored'} ${property.name}`,
    });
    return property;
  }

  async setKyc(adminId: string, id: string, { status, reason }: UpdateKycDto) {
    const { property, userId, ...tenant } = await this.prisma.tenant.update({
      where: { id },
      data: { kycStatus: status },
      select: {
        id: true,
        fullName: true,
        propertyId: true,
        kycStatus: true,
        userId: true,
        property: { select: { ownerId: true } },
      },
    });
    const result = `ID check for ${tenant.fullName}: ${status}${reason ? ` (${reason})` : ''}`;
    await this.audit.log({
      actorAdminId: adminId,
      propertyId: tenant.propertyId,
      action: 'tenant.kyc',
      entity: 'tenant',
      entityId: id,
      summary: result,
    });
    await this.notifications.notify([property.ownerId, userId], {
      kind: NotificationKind.system,
      title: 'ID check updated',
      body: result,
    });
    return tenant;
  }

  private async requireUser(id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: USER_FIELDS,
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  private logUser(
    adminId: string,
    user: { id: string; name: string; phone: string },
    action: string,
    result: string,
  ) {
    return this.audit.log({
      actorAdminId: adminId,
      action: `user.${action}`,
      entity: 'user',
      entityId: user.id,
      summary: `${user.name || user.phone}: ${result}`,
    });
  }
}
