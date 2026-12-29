import { applyDecorators } from '@nestjs/common';
import {
  Matches,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

export const INDIA_TIMEZONE = 'Asia/Kolkata';
export const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Today's calendar date in India, as YYYY-MM-DD. */
export function todayInIndia(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: INDIA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export const currentMonth = (now = new Date()): string => todayInIndia(now).slice(0, 7);

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Adds calendar months; 31 January plus one month is the end of February. */
export function addMonths(isoDate: string, months: number): string {
  const d = new Date(`${isoDate}T00:00:00.000Z`);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() < day) d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

export function endOfMonth(month: string): string {
  return addDays(addMonths(`${month}-01`, 1), -1);
}

export function isRealDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

@ValidatorConstraint({ name: 'isoDay' })
class IsoDayConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) {
    return isRealDate(value);
  }
  defaultMessage() {
    return 'Enter a date as YYYY-MM-DD';
  }
}

/** A real calendar day; 2026-02-30 is refused. */
export const IsIsoDay = () => applyDecorators(Validate(IsoDayConstraint));
export const IsMonth = () => Matches(MONTH_REGEX, { message: 'Enter a month as YYYY-MM' });
