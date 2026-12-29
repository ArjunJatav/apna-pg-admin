import { Prisma } from '@prisma/client';
import { invoiceBalance, invoiceStatus, invoiceTotal } from './invoice.rules';

export const INVOICE_INCLUDE = {
  payments: { where: { voidedAt: null }, orderBy: { receivedAt: 'desc' }, take: 1 },
} satisfies Prisma.RentInvoiceInclude;

type InvoiceWithLastPayment = Prisma.RentInvoiceGetPayload<{ include: typeof INVOICE_INCLUDE }>;

export function presentInvoice(invoice: InvoiceWithLastPayment) {
  const [last] = invoice.payments;
  return {
    id: invoice.id,
    propertyId: invoice.propertyId,
    tenantId: invoice.tenantId,
    billingMonth: invoice.billingMonth,
    rentAmount: invoice.rentAmount,
    electricityAmount: invoice.electricityAmount,
    messAmount: invoice.messAmount,
    lateFee: invoice.lateFee,
    totalAmount: invoiceTotal(invoice),
    paidAmount: invoice.paidAmount,
    balanceDue: invoiceBalance(invoice),
    dueDate: invoice.dueDate,
    status: invoiceStatus(invoice),
    lastPayment: last
      ? { mode: last.mode, receivedAt: last.receivedAt, receiptNumber: last.receiptNumber }
      : null,
    createdAt: invoice.createdAt,
    updatedAt: invoice.updatedAt,
  };
}
