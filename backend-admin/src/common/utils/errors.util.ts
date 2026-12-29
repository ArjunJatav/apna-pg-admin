import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

const FIELD_MESSAGE = 'Check the highlighted fields';

/** A 400 that names the wrong fields, in the same shape as validation errors. */
export function invalidFields(fields: Record<string, string>): BadRequestException {
  return new BadRequestException({ code: 'VALIDATION_FAILED', message: FIELD_MESSAGE, fields });
}

/** A 409 with a code the apps can translate. */
export function conflict(code: string, message: string, fields?: Record<string, string>) {
  return new ConflictException({ code, message, ...(fields ? { fields } : {}) });
}

/** Turns a unique-constraint failure into `replacement`; rethrows anything else. */
export function replaceDuplicate(replacement: Error) {
  return (error: unknown): never => {
    const isDuplicate =
      error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
    throw isDuplicate ? replacement : error;
  };
}
