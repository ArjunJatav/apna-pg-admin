import { RentInvoice } from '@prisma/client';
import { todayInIndia } from '../common/utils/date.util';

export type InvoiceStatus = 'pending' | 'partial' | 'paid' | 'overdue';

export const RENT_DUE_DAY = '05';

type Amounts = Pick<
  RentInvoice,
  'rentAmount' | 'electricityAmount' | 'messAmount' | 'lateFee' | 'paidAmount'
>;

export const invoiceTotal = (i: Amounts): number =>
  i.rentAmount + i.electricityAmount + i.messAmount + i.lateFee;

export const invoiceBalance = (i: Amounts): number => invoiceTotal(i) - i.paidAmount;

export function invoiceStatus(
  invoice: Amounts & Pick<RentInvoice, 'dueDate'>,
  today = todayInIndia(),
): InvoiceStatus {
  if (invoiceBalance(invoice) <= 0) return 'paid';
  if (invoice.paidAmount > 0) return 'partial';
  return invoice.dueDate < today ? 'overdue' : 'pending';
}

/** Rent is due on the 5th, or on the joining date for someone who joins later. */
export function dueDateFor(month: string, joiningDate: string): string {
  const usual = `${month}-${RENT_DUE_DAY}`;
  return joiningDate > usual ? joiningDate : usual;
}

/**
 * Splits an amount into whole rupees that add up exactly; the first few people
 * pay one rupee more when it does not divide evenly.
 */
export function splitEqually(total: number, people: number): number[] {
  if (people <= 0) return [];
  const base = Math.floor(total / people);
  const extra = total - base * people;
  return Array.from({ length: people }, (_, index) => base + (index < extra ? 1 : 0));
}
