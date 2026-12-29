import { Injectable, NotFoundException } from '@nestjs/common';
import {
  NotificationKind,
  Prisma,
  SubscriptionPaymentStatus,
  TicketStatus,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { AppConfigService } from '../app-config/app-config.service';
import { AuditService } from '../audit/audit.service';
import { addDays, currentMonth, todayInIndia } from '../common/utils/date.util';
import { CURRENT_STAY } from '../inventory/inventory.presenter';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateBroadcastDto,
  ListTicketsQuery,
  PageQuery,
  UpdateSettingsDto,
  UpdateTicketDto,
} from './admin.dto';

const PAGE_SIZE = 50;
const SIGNUP_DAYS = 14;

const TICKET_INCLUDE = {
  user: { select: { id: true, name: true, phone: true, role: true } },
  assignedAdmin: { select: { id: true, name: true } },
} satisfies Prisma.SupportTicketInclude;

/** Platform numbers, broadcasts, support tickets, settings and the audit log. */
@Injectable()
export class AdminOpsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly settings: AppConfigService,
    private readonly audit: AuditService,
  ) {}

  async stats() {
    const today = todayInIndia();
    const firstDay = addDays(today, 1 - SIGNUP_DAYS);
    const newOwner = { role: UserRole.owner, deletedAt: null };
    const [owners, suspendedOwners, tenantAccounts, openTickets, revenue, signups] =
      await Promise.all([
        this.prisma.user.count({ where: newOwner }),
        this.prisma.user.count({ where: { ...newOwner, status: UserStatus.suspended } }),
        this.prisma.user.count({ where: { role: UserRole.tenant, deletedAt: null } }),
        this.prisma.supportTicket.count({
          where: { status: { in: [TicketStatus.open, TicketStatus.in_progress] } },
        }),
        this.prisma.subscriptionPayment.aggregate({
          where: {
            status: SubscriptionPaymentStatus.paid,
            paidAt: { gte: new Date(`${currentMonth()}-01T00:00:00+05:30`) },
          },
          _sum: { amount: true },
        }),
        this.prisma.user.findMany({
          where: { ...newOwner, createdAt: { gte: new Date(`${firstDay}T00:00:00+05:30`) } },
          select: { createdAt: true },
        }),
      ]);

    const perDay = new Map<string, number>();
    for (const { createdAt } of signups) {
      const day = todayInIndia(createdAt);
      perDay.set(day, (perDay.get(day) ?? 0) + 1);
    }
    return {
      owners,
      suspendedOwners,
      tenantAccounts,
      openTickets,
      subscriptionRevenueThisMonth: revenue._sum.amount ?? 0,
      ownerSignups: Array.from({ length: SIGNUP_DAYS }, (_, index) => {
        const date = addDays(firstDay, index);
        return { date, count: perDay.get(date) ?? 0 };
      }),
    };
  }

  listBroadcasts() {
    return this.prisma.broadcast.findMany({
      include: { admin: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: PAGE_SIZE,
    });
  }

  /** Puts a message in the app of everyone who matches, right away. */
  async sendBroadcast(adminId: string, dto: CreateBroadcastDto) {
    const city = dto.targetCity ? { equals: dto.targetCity, mode: 'insensitive' as const } : null;
    const recipients = await this.prisma.user.findMany({
      where: {
        deletedAt: null,
        status: UserStatus.active,
        role: dto.targetRole ?? { not: null },
        ...(city
          ? {
              OR: [
                { properties: { some: { city } } },
                { tenancies: { some: { ...CURRENT_STAY, property: { city } } } },
              ],
            }
          : {}),
      },
      select: { id: true },
    });
    const deliveryCount = await this.notifications.notify(
      recipients.map((r) => r.id),
      { kind: NotificationKind.system, title: dto.title, body: dto.body },
    );
    const broadcast = await this.prisma.broadcast.create({
      data: { ...dto, adminId, deliveryCount },
      include: { admin: { select: { name: true } } },
    });
    await this.audit.log({
      actorAdminId: adminId,
      action: 'broadcast.send',
      entity: 'broadcast',
      entityId: broadcast.id,
      summary: `Sent "${dto.title}" to ${deliveryCount} people`,
    });
    return broadcast;
  }

  listTickets({ status }: ListTicketsQuery) {
    return this.prisma.supportTicket.findMany({
      where: { status },
      include: TICKET_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async updateTicket(adminId: string, id: string, dto: UpdateTicketDto) {
    const existing = await this.prisma.supportTicket.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Ticket not found');
    const ticket = await this.prisma.supportTicket.update({
      where: { id },
      data: { ...dto, assignedAdminId: adminId },
      include: TICKET_INCLUDE,
    });
    if (dto.replyNote && dto.replyNote !== existing.replyNote) {
      await this.notifications.notify([ticket.userId], {
        kind: NotificationKind.system,
        title: `Reply: ${ticket.subject}`,
        body: dto.replyNote,
      });
    }
    return ticket;
  }

  async updateSettings(adminId: string, dto: UpdateSettingsDto) {
    const saved = await this.settings.set({ maintenanceBanner: dto.maintenanceBanner ?? null });
    await this.audit.log({
      actorAdminId: adminId,
      action: 'settings.update',
      entity: 'settings',
      summary: saved.maintenanceBanner ? 'Changed the banner' : 'Removed the banner',
    });
    return saved;
  }

  async listAuditLogs({ page = 1, limit = PAGE_SIZE }: PageQuery) {
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        include: {
          actorUser: { select: { name: true } },
          actorAdmin: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.auditLog.count(),
    ]);
    const items = rows.map(({ actorUser, actorAdmin, ...row }) => ({
      ...row,
      actorName: actorAdmin?.name ?? actorUser?.name ?? 'System',
      actorType: actorAdmin ? 'admin' : actorUser ? 'owner' : 'system',
    }));
    return { items, total, page, limit };
  }
}
