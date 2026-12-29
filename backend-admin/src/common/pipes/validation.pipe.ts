import { BadRequestException, ValidationError, ValidationPipe } from '@nestjs/common';

function flattenErrors(errors: ValidationError[], parentPath = ''): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const err of errors) {
    const key = parentPath ? `${parentPath}.${err.property}` : err.property;
    if (err.constraints) {
      const firstConstraint = Object.values(err.constraints)[0];
      if (firstConstraint) {
        fields[key] = firstConstraint;
      }
    }
    if (err.children && err.children.length > 0) {
      Object.assign(fields, flattenErrors(err.children, key));
    }
  }
  return fields;
}

export function createAppValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: false,
    transformOptions: { enableImplicitConversion: true },
    exceptionFactory: (errors: ValidationError[]) => {
      const fields = flattenErrors(errors);
      return new BadRequestException({
        code: 'VALIDATION_FAILED',
        message: 'Check the highlighted fields',
        fields,
      });
    },
  });
}
