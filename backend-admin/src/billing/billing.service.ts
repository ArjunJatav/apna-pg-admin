import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationKind, Prisma, RentInvoice, Tenant, TenantStatus } from '@prisma/client';
import { randomBytes } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { endOfMonth, todayInIndia } from '../common/utils/date.util';
import { conflict, invalidFields } from '../common/utils/errors.util';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { MonthDto, RecordPaymentDto, VoidPaymentsDto } from './billing.dto';
import { INVOICE_INCLUDE, presentInvoice } from './billing.presenter';
import { dueDateFor, invoiceBalance } from './invoice.rules';

const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

const receiptNumber = (month: string) =>
  `APG-${month.replace('-', '')}-${randomBytes(4).toString('hex').toUpperCase()}`;

/** Today keeps the clock time; an earlier day is recorded at noon in India. */
function receivedAtFor(receivedOn: string | undefined): Date {
  if (!receivedOn || receivedOn === todayInIndia()) return new Date();
  return new Date(`${receivedOn}T12:00:00+05:30`);
}

@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  async list(propertyId: string, { month }: MonthDto) {
    const invoices = await this.prisma.rentInvoice.findMany({
      where: { propertyId, billingMonth: month },
      include: INVOICE_INCLUDE,
      orderBy: { createdAt: 'asc' },
    });
    return invoices.map(presentInvoice);
  }

  async listForTenant(tenantId: string, propertyId?: string) {
    const invoices = await this.prisma.rentInvoice.findMany({
      where: { tenantId, propertyId },
      include: INVOICE_INCLUDE,
      orderBy: { billingMonth: 'desc' },
    });
    return invoices.map(presentInvoice);
  }

  /** Bills everyone who stays in the property during the month, once each. */
  async generateMonth(userId: string, propertyId: string, { month }: MonthDto) {
    const tenants = await this.prisma.tenant.findMany({
      where: {
        propertyId,
        status: TenantStatus.active,
        joiningDate: { lte: endOfMonth(month) },
        OR: [{ moveOutDate: null }, { moveOutDate: { gte: `${month}-01` } }],
      },
    });
    const { count } = await this.prisma.rentInvoice.createMany({
      data: tenants.map((tenant) => this.newInvoice(tenant, month)),
      skipDuplicates: true,
    });
    if (count > 0) {
      await this.audit.log({
        actorUserId: userId,
        propertyId,
        action: 'invoice.generate',
        entity: 'invoice',
        summary: `Created ${count} bills for ${month}`,
      });
    }
    return { createdCount: count };
  }

  async recordPayment(userId: string, propertyId: string, dto: RecordPaymentDto) {
    if (dto.receivedOn && dto.receivedOn > todayInIndia()) {
      throw invalidFields({ receivedOn: 'Cannot be in the future' });
    }
    const tenant = await this.requireTenant(propertyId, dto.tenantId);

    const { invoice, amount } = await this.prisma.$transaction(async (tx) => {
      const locked = await this.lockInvoice(tx, tenant, dto.month);
      const lateFee = locked.lateFee + (dto.lateFee ?? 0);
      const balance = invoiceBalance({ ...locked, lateFee });
      const paying = dto.amount ?? balance;
      if (balance <= 0) throw conflict('ALREADY_PAID', 'This bill is already paid');
      if (paying > balance) {
        throw invalidFields({ amount: `The balance is only ${rupees(balance)}` });
      }

      await tx.rentPayment.create({
        data: {
          invoiceId: locked.id,
          amount: paying,
          mode: dto.mode,
          reference: dto.reference,
          receiptNumber: receiptNumber(dto.month),
          receivedAt: receivedAtFor(dto.receivedOn),
        },
      });
      const updated = await tx.rentInvoice.update({
        where: { id: locked.id },
        data: { lateFee, paidAmount: { increment: paying } },
        include: INVOICE_INCLUDE,
      });
      await this.audit.log(
        {
          actorUserId: userId,
          propertyId,
          action: 'payment.create',
          entity: 'invoice',
          entityId: locked.id,
          summary: `Received ${rupees(paying)} from ${tenant.fullName} by ${dto.mode}`,
        },
        tx,
      );
      return { invoice: updated, amount: paying };
    });

    await this.notifications.notify([tenant.userId], {
      kind: NotificationKind.payment,
      title: 'Payment received',
      body: `${rupees(amount)} received for ${dto.month}`,
    });
    return presentInvoice(invoice);
  }

  /** Marks a bill as unpaid again. The payments stay on record as voided. */
  async voidPayments(userId: string, propertyId: string, dto: VoidPaymentsDto) {
    const tenant = await this.requireTenant(propertyId, dto.tenantId);
    const invoice = await this.prisma.$transaction(async (tx) => {
      const locked = await this.lockInvoice(tx, tenant, dto.month);
      await tx.rentPayment.updateMany({
        where: { invoiceId: locked.id, voidedAt: null },
        data: { voidedAt: new Date() },
      });
      await this.audit.log(
        {
          actorUserId: userId,
          propertyId,
          action: 'payment.void',
          entity: 'invoice',
          entityId: locked.id,
          summary: `Marked the ${dto.month} bill of ${tenant.fullName} as unpaid`,
        },
        tx,
      );
      return tx.rentInvoice.update({
        where: { id: locked.id },
        data: { paidAmount: 0 },
        include: INVOICE_INCLUDE,
      });
    });
    return presentInvoice(invoice);
  }

  /** Reminds the tenant in the app, and returns a message for WhatsApp. */
  async remind(propertyId: string, invoiceId: string) {
    const invoice = await this.prisma.rentInvoice.findFirst({
      where: { id: invoiceId, propertyId },
      include: { tenant: true, property: { select: { name: true } } },
    });
    if (!invoice) throw new NotFoundException('Bill not found');
    const balance = invoiceBalance(invoice);
    if (balance <= 0) throw conflict('ALREADY_PAID', 'This bill is already paid');

    const { tenant, property, billingMonth } = invoice;
    await this.prisma.$transaction([
      this.prisma.rentInvoice.update({
        where: { id: invoiceId },
        data: { remindedOn: todayInIndia() },
      }),
      this.prisma.messageLog.create({
        data: { propertyId, recipientPhone: tenant.phone, templateName: 'rent_reminder' },
      }),
    ]);
    await this.notifications.notify([tenant.userId], {
      kind: NotificationKind.payment,
      title: 'Rent reminder',
      body: `${rupees(balance)} is due for ${billingMonth} at ${property.name}`,
    });
    const message =
      `Hi ${tenant.fullName}, ${rupees(balance)} is due for ${billingMonth} at ` +
      `${property.name}. Please pay at your earliest convenience. - Apna PG`;
    return {
      whatsAppUrl: `https://wa.me/${tenant.phone.replace('+', '')}?text=${encodeURIComponent(message)}`,
    };
  }

  /**
   * Adds charges to the month's bills, creating a bill where there is none.
   * `set` replaces the amount; `increment` adds to it. Returns false, changing
   * nothing, when the new total would be less than what is already paid.
   */
  async addCharge(
    tx: Prisma.TransactionClient,
    params: {
      field: 'electricityAmount' | 'messAmount';
      how: 'set' | 'increment';
      tenant: Tenant;
      month: string;
      amount: number;
    },
  ): Promise<boolean> {
    const { field, how, tenant, month, amount } = params;
    const invoice = await this.lockInvoice(tx, tenant, month);
    const value = how === 'set' ? amount : invoice[field] + amount;
    if (invoiceBalance({ ...invoice, [field]: value }) < 0) return false;
    await tx.rentInvoice.update({ where: { id: invoice.id }, data: { [field]: value } });
    return true;
  }

  /** Finds or creates the bill and holds it until the transaction ends. */
  private async lockInvoice(
    tx: Prisma.TransactionClient,
    tenant: Tenant,
    month: string,
  ): Promise<RentInvoice> {
    await tx.rentInvoice.createMany({
      data: this.newInvoice(tenant, month),
      skipDuplicates: true,
    });
    const where = { tenantId_billingMonth: { tenantId: tenant.id, billingMonth: month } };
    const { id } = await tx.rentInvoice.findUniqueOrThrow({ where, select: { id: true } });
    await tx.$queryRaw`SELECT id FROM rent_invoices WHERE id = ${id}::uuid FOR UPDATE`;
    return tx.rentInvoice.findUniqueOrThrow({ where });
  }

  private newInvoice(tenant: Tenant, month: string): Prisma.RentInvoiceCreateManyInput {
    return {
      propertyId: tenant.propertyId,
      tenantId: tenant.id,
      billingMonth: month,
      rentAmount: tenant.monthlyRent,
      dueDate: dueDateFor(month, tenant.joiningDate),
    };
  }

  private async requireTenant(propertyId: string, id: string): Promise<Tenant> {
    const tenant = await this.prisma.tenant.findFirst({ where: { id, propertyId } });
    if (!tenant) throw new NotFoundException('Tenant not found');
    return tenant;
  }
}
