import { dueDateFor, invoiceBalance, invoiceStatus, splitEqually } from './invoice.rules';

const bill = {
  rentAmount: 8000,
  electricityAmount: 500,
  messAmount: 0,
  lateFee: 100,
  paidAmount: 0,
  dueDate: '2026-12-05',
};

describe('invoice rules', () => {
  it('adds every charge and takes off what was paid', () => {
    expect(invoiceBalance({ ...bill, paidAmount: 600 })).toBe(8000);
  });

  it.each([
    [0, '2026-12-05', 'pending'],
    [0, '2026-12-06', 'overdue'],
    [100, '2026-12-06', 'partial'],
    [8600, '2026-12-06', 'paid'],
  ])('with %i paid on %s the bill is %s', (paidAmount, today, expected) => {
    expect(invoiceStatus({ ...bill, paidAmount }, today)).toBe(expected);
  });

  it('is due on the 5th, or on the joining date when that is later', () => {
    expect(dueDateFor('2026-12', '2026-01-10')).toBe('2026-12-05');
    expect(dueDateFor('2026-12', '2026-12-20')).toBe('2026-12-20');
  });

  it('splits a bill without losing a rupee', () => {
    expect(splitEqually(1000, 3)).toEqual([334, 333, 333]);
    expect(splitEqually(1000, 0)).toEqual([]);
  });
});
