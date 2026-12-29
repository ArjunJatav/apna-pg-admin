import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'Something went wrong';
    let fields: Record<string, string> | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse() as any;

      code = this.statusToCode(status);
      if (status === HttpStatus.TOO_MANY_REQUESTS) {
        message = 'Too many attempts. Please wait a few minutes and try again.';
      }

      if (typeof body === 'string') {
        if (status !== HttpStatus.TOO_MANY_REQUESTS) message = body;
      } else if (body && typeof body === 'object') {
        if (body.code) code = body.code;
        if (body.fields && typeof body.fields === 'object') {
          fields = body.fields;
        }
        if (Array.isArray(body.message)) {
          // class-validator array messages if not already mapped by exceptionFactory
          message = 'Check the highlighted fields';
          if (!fields) {
            fields = {};
            for (const msg of body.message) {
              if (typeof msg === 'string') {
                const firstWord = msg.split(' ')[0];
                fields[firstWord] = msg;
              }
            }
          }
          code = 'VALIDATION_FAILED';
        } else if (typeof body.message === 'string' && status !== HttpStatus.TOO_MANY_REQUESTS) {
          message = body.message;
        }
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      const mapped = this.mapPrismaError(exception);
      status = mapped.status;
      code = mapped.code;
      message = mapped.message;
      if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
        this.logger.error(exception.message, exception.stack);
      }
    } else if (exception instanceof Error) {
      this.logger.error(exception.message, exception.stack);
    } else {
      this.logger.error('Unknown exception', String(exception));
    }

    res.status(status).json({
      error: {
        code,
        message,
        ...(fields && Object.keys(fields).length > 0 ? { fields } : {}),
      },
    });
  }

  /**
   * Database errors that come from bad input (an id that does not exist, a
   * duplicate value, a row that other rows still point at) are the caller's
   * problem, not a server crash.
   */
  private mapPrismaError(err: Prisma.PrismaClientKnownRequestError): {
    status: number;
    code: string;
    message: string;
  } {
    switch (err.code) {
      case 'P2002':
        return {
          status: HttpStatus.CONFLICT,
          code: 'CONFLICT',
          message: 'A record with these details already exists',
        };
      case 'P2003':
      case 'P2014':
        return {
          status: HttpStatus.CONFLICT,
          code: 'IN_USE',
          message: 'This record is still in use and cannot be removed',
        };
      case 'P2023':
      case 'P2025':
        return { status: HttpStatus.NOT_FOUND, code: 'NOT_FOUND', message: 'Record not found' };
      default:
        return {
          status: HttpStatus.INTERNAL_SERVER_ERROR,
          code: 'INTERNAL_ERROR',
          message: 'Something went wrong',
        };
    }
  }

  private statusToCode(status: number): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'VALIDATION_FAILED';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'RATE_LIMITED';
      case HttpStatus.GONE:
        return 'EXPIRED';
      case HttpStatus.PAYLOAD_TOO_LARGE:
        return 'FILE_TOO_LARGE';
      case HttpStatus.SERVICE_UNAVAILABLE:
        return 'UNAVAILABLE';
      default:
        return 'INTERNAL_ERROR';
    }
  }
}
