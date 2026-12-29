import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { Matches } from 'class-validator';

const LOOSE_MOBILE = /^(?:\+?91|0)?([6-9]\d{9})$/;
const STORED_MOBILE = /^\+91[6-9]\d{9}$/;

/** `98765 43210`, `09876543210` and `+91-98765-43210` all become `+919876543210`. */
export function normalizeIndianPhone(input: string): string | null {
  const digits = LOOSE_MOBILE.exec((input ?? '').replace(/[\s-]/g, ''))?.[1];
  return digits ? `+91${digits}` : null;
}

/** Normalises a phone field, then checks it is an Indian mobile number. */
export const IsIndianPhone = () =>
  applyDecorators(
    Transform(({ value }) =>
      typeof value === 'string' ? (normalizeIndianPhone(value) ?? value) : value,
    ),
    Matches(STORED_MOBILE, { message: 'Enter a valid 10-digit mobile number' }),
  );
