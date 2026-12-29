import { Injectable } from '@nestjs/common';
import { SubscriptionPaymentStatus, UserRole } from '@prisma/client';
import { invoiceBalance, invoiceStatus, invoiceTotal } from '../billing/invoice.rules';
import { toCsv } from '../common/utils/csv.util';
import { addDays, todayInIndia } from '../common/utils/date.util';
import { ConsoleScope } from '../console/console.service';
import { PrismaService } from '../prisma/prisma.service';

export const OWNER_REPORTS = ['tenants', 'payments', 'dues', 'expenses'] as const;
export const ADMIN_REPORTS = [...OWNER_REPORTS, 'owners', 'subscriptions'] as const;
export type ReportType = (typeof ADMIN_REPORTS)[number];

/** Both days are included. */
export interface ReportRange {
  from: string;
  to: string;
}

const startOfDay = (day: string) => new Date(`${day}T00:00:00+05:30`);
const indiaDay = (date: Date | null) => (date ? todayInIndia(date) : '');

/** CSV files of one owner's records, or of everyone's for a super admin. */
@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  build(type: ReportType, scope: ConsoleScope, range: ReportRange): Promise<string> {
    const builders: Record<ReportType, () => Promise<string>> = {
      tenants: () => this.tenants(scope),
      payments: () => this.payments(scope, range),
      dues: () => this.dues(scope),
      expenses: () => this.expenses(scope, range),
      owners: () => this.owners(),
      subscriptions: () => this.subscriptions(range),
    };
    return builders[type]();
  }

  private async tenants({ ownerId }: ConsoleScope) {
    const rows = await this.prisma.tenant.findMany({
      where: { property: { ownerId } },
      include: { property: { select: { name: true } } },
      orderBy: [{ status: 'asc' }, { fullName: 'asc' }],
    });
    return toCsv(
      ['Name', 'Phone', 'Property', 'Room', 'Bed', 'Rent', 'Joined', 'Moved out', 'Status', 'KYC'],
      rows.map((t) => [
        t.fullName,
        t.phone.replace('+91', ''),
        t.property.name,
        t.roomName,
        t.bedNumber,
        t.monthlyRent,
        t.joiningDate,
        t.moveOutDate,
        t.status,
        t.kycStatus,
      ]),
    );
  }

  private async payments({ ownerId }: ConsoleScope, range: ReportRange) {
    const rows = await this.prisma.rentPayment.findMany({
      where: {
        voidedAt: null,
        invoice: { property: { ownerId } },
        receivedAt: this.within(range),
      },
      include: {
        invoice: {
          include: {
            tenant: { select: { fullName: true } },
            property: { select: { name: true } },
          },
        },
      },
      orderBy: { receivedAt: 'asc' },
    });
    return toCsv(
      ['Date', 'Receipt', 'Tenant', 'Property', 'Month', 'Amount', 'Mode', 'Reference'],
      rows.map((p) => [
        indiaDay(p.receivedAt),
        p.receiptNumber,
        p.invoice.tenant.fullName,
        p.invoice.property.name,
        p.invoice.billingMonth,
        p.amount,
        p.mode,
        p.reference,
      ]),
    );
  }

  private async dues({ ownerId }: ConsoleScope) {
    const rows = await this.prisma.rentInvoice.findMany({
      where: { property: { ownerId } },
      include: {
        tenant: { select: { fullName: true, phone: true } },
        property: { select: { name: true } },
      },
      orderBy: [{ billingMonth: 'desc' }, { createdAt: 'asc' }],
    });
    return toCsv(
      ['Tenant', 'Phone', 'Property', 'Month', 'Total', 'Paid', 'Balance', 'Due date', 'Status'],
      rows
        .filter((i) => invoiceBalance(i) > 0)
        .map((i) => [
          i.tenant.fullName,
          i.tenant.phone.replace('+91', ''),
          i.property.name,
          i.billingMonth,
          invoiceTotal(i),
          i.paidAmount,
          invoiceBalance(i),
          i.dueDate,
          invoiceStatus(i),
        ]),
    );
  }

  private async expenses({ ownerId }: ConsoleScope, { from, to }: ReportRange) {
    const rows = await this.prisma.expense.findMany({
      where: { voidedAt: null, property: { ownerId }, expenseDate: { gte: from, lte: to } },
      include: { property: { select: { name: true } } },
      orderBy: { expenseDate: 'asc' },
    });
    return toCsv(
      ['Date', 'Property', 'Category', 'Title', 'Amount', 'Notes'],
      rows.map((e) => [e.expenseDate, e.property.name, e.category, e.title, e.amount, e.notes]),
    );
  }

  private async owners() {
    const rows = await this.prisma.user.findMany({
      where: { role: UserRole.owner, deletedAt: null },
      include: {
        subscription: { include: { plan: true } },
        _count: { select: { properties: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    return toCsv(
      ['Name', 'Organisation', 'Phone', 'Email', 'Properties', 'Plan', 'Valid until', 'Joined'],
      rows.map((o) => [
        o.name,
        o.organization,
        o.phone.replace('+91', ''),
        o.email,
        o._count.properties,
        o.subscription?.plan.name,
        o.subscription?.currentPeriodEnd,
        indiaDay(o.createdAt),
      ]),
    );
  }

  private async subscriptions(range: ReportRange) {
    const rows = await this.prisma.subscriptionPayment.findMany({
      where: { status: { not: SubscriptionPaymentStatus.pending }, paidAt: this.within(range) },
      include: { owner: { select: { name: true, phone: true } }, plan: true },
      orderBy: { paidAt: 'asc' },
    });
    return toCsv(
      ['Date', 'Owner', 'Phone', 'Plan', 'Months', 'Amount', 'Status', 'Payment ID', 'Refund note'],
      rows.map((p) => [
        indiaDay(p.paidAt),
        p.owner.name,
        p.owner.phone.replace('+91', ''),
        p.plan.name,
        p.months,
        p.amount,
        p.status,
        p.gatewayPaymentId,
        p.refundNote,
      ]),
    );
  }

  private within({ from, to }: ReportRange) {
    return { gte: startOfDay(from), lt: startOfDay(addDays(to, 1)) };
  }
}
