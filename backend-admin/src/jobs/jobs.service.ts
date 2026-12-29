import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InviteStatus, NotificationKind, SubscriptionStatus, TenantStatus } from '@prisma/client';
import { invoiceBalance } from '../billing/invoice.rules';
import { addDays, INDIA_TIMEZONE, todayInIndia } from '../common/utils/date.util';
import { DAY_MS } from '../config/env';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

/** Days before the due date on which a tenant is reminded. */
const REMIND_BEFORE_DAYS = 2;
const REMIND_EVERY_DAYS = 3;

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron('5 0 * * *', { timeZone: INDIA_TIMEZONE })
  async startOfDay(): Promise<void> {
    await this.updateStays();
    await this.expireInvites();
    await this.expireSubscriptions();
    await this.deleteOldRecords();
  }

  @Cron('0 10 * * *', { timeZone: INDIA_TIMEZONE })
  async morning(): Promise<void> {
    await this.remindRent();
  }

  /** Starts booked stays on their joining date and ends planned ones. */
  async updateStays(today = todayInIndia()): Promise<void> {
    const started = await this.prisma.tenant.updateMany({
      where: { status: TenantStatus.upcoming, joiningDate: { lte: today } },
      data: { status: TenantStatus.active },
    });
    const ended = await this.prisma.tenant.updateMany({
      where: { status: TenantStatus.active, moveOutDate: { lte: today } },
      data: { status: TenantStatus.inactive },
    });
    this.logger.log(`Stays: ${started.count} started, ${ended.count} ended`);
  }

  async expireInvites(): Promise<void> {
    await this.prisma.tenantInvite.updateMany({
      where: {
        status: { in: [InviteStatus.sent, InviteStatus.opened, InviteStatus.changes_requested] },
        expiresAt: { lt: new Date() },
      },
      data: { status: InviteStatus.expired },
    });
  }

  /** The bed limit falls back to the free plan by itself once this is set. */
  async expireSubscriptions(today = todayInIndia()): Promise<void> {
    const ended = await this.prisma.ownerSubscription.findMany({
      where: { status: SubscriptionStatus.active, currentPeriodEnd: { lt: today } },
      select: { id: true, ownerId: true },
    });
    await this.prisma.ownerSubscription.updateMany({
      where: { id: { in: ended.map((s) => s.id) } },
      data: { status: SubscriptionStatus.past_due },
    });
    await this.notifications.notify(
      ended.map((s) => s.ownerId),
      {
        kind: NotificationKind.system,
        title: 'Your plan has ended',
        body: 'Renew it to add more beds. Your data is safe.',
      },
    );
  }

  /** Reminds tenants with an app about unpaid rent, once every few days. */
  async remindRent(today = todayInIndia()): Promise<number> {
    const invoices = await this.prisma.rentInvoice.findMany({
      where: {
        dueDate: { lte: addDays(today, REMIND_BEFORE_DAYS) },
        tenant: { status: TenantStatus.active, userId: { not: null } },
        OR: [{ remindedOn: null }, { remindedOn: { lte: addDays(today, -REMIND_EVERY_DAYS) } }],
      },
      include: {
        tenant: { select: { userId: true } },
        property: { select: { name: true } },
      },
    });
    const unpaid = invoices.filter((invoice) => invoiceBalance(invoice) > 0);
    for (const invoice of unpaid) {
      const when = invoice.dueDate < today ? 'was due' : 'is due';
      await this.notifications.notify([invoice.tenant.userId], {
        kind: NotificationKind.payment,
        title: invoice.dueDate < today ? 'Rent overdue' : 'Rent due soon',
        body: `₹${invoiceBalance(invoice).toLocaleString('en-IN')} ${when} on ${invoice.dueDate} at ${invoice.property.name}`,
      });
    }
    await this.prisma.rentInvoice.updateMany({
      where: { id: { in: unpaid.map((i) => i.id) } },
      data: { remindedOn: today },
    });
    return unpaid.length;
  }

  private async deleteOldRecords(): Promise<void> {
    const now = new Date();
    const monthAgo = new Date(now.getTime() - 30 * DAY_MS);
    await this.prisma.$transaction([
      this.prisma.otpCode.deleteMany({
        where: { createdAt: { lt: new Date(now.getTime() - DAY_MS) } },
      }),
      this.prisma.idempotencyKey.deleteMany({ where: { expiresAt: { lt: now } } }),
      this.prisma.refreshToken.deleteMany({ where: { expiresAt: { lt: monthAgo } } }),
    ]);
  }
}
