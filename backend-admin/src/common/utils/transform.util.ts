import { Transform } from 'class-transformer';

/** Trims text before it is validated. */
export const Trim = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

/** Trims text and turns an empty value into null, for optional fields. */
export const TrimToNull = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() || null : value));

/**
 * Keeps a JSON boolean, and reads "true"/"false" from a query string. Implicit
 * conversion alone would turn the text "false" into true.
 */
export const ToBoolean = () =>
  Transform(({ obj, key }) => {
    const raw = obj[key];
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return raw;
  });
