import { toCsv } from './csv.util';
import { addMonths, endOfMonth, isRealDate, todayInIndia } from './date.util';
import { normalizeIndianPhone } from './phone.util';

describe('dates', () => {
  it('uses the calendar day in India', () => {
    expect(todayInIndia(new Date('2026-12-31T20:00:00Z'))).toBe('2027-01-01');
  });

  it('keeps month ends inside the month', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(endOfMonth('2028-02')).toBe('2028-02-29');
  });

  it('refuses days that do not exist', () => {
    expect(isRealDate('2026-02-30')).toBe(false);
    expect(isRealDate('2026-02-28')).toBe(true);
  });
});

describe('phone numbers', () => {
  it.each(['98765 43210', '09876543210', '+91-98765-43210', '919876543210'])(
    'reads %s as one number',
    (input) => expect(normalizeIndianPhone(input)).toBe('+919876543210'),
  );

  it.each(['12345', '5876543210', '98765432101'])('refuses %s', (input) =>
    expect(normalizeIndianPhone(input)).toBeNull(),
  );
});

describe('CSV', () => {
  it('quotes text and never lets a cell run as a formula', () => {
    const csv = toCsv(['Name', 'Amount'], [['=HYPERLINK("x")', -5]]);
    expect(csv).toBe('\uFEFF"Name","Amount"\r\n"\'=HYPERLINK(""x"")",-5');
  });
});
