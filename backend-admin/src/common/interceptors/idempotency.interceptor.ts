import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import { catchError, from, mergeMap, Observable, of, throwError } from 'rxjs';
import { DAY_MS } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { IDEMPOTENT_KEY, JwtUserPayload } from '../decorators/auth.metadata';
import { conflict, replaceDuplicate } from '../utils/errors.util';

/** Marks a request that has started but not finished. */
const IN_PROGRESS = 0;
const MAX_KEY_LENGTH = 200;

/**
 * Runs a request with an `Idempotency-Key` header once. The key is claimed
 * before the work starts, so a repeat that arrives meanwhile is refused, and a
 * later one gets the first answer again. A failed request frees its key.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly logger = new Logger(IdempotencyInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const isIdempotent = this.reflector.getAllAndOverride<boolean>(IDEMPOTENT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const req = context.switchToHttp().getRequest<Request & { user?: JwtUserPayload }>();
    const res = context.switchToHttp().getResponse<Response>();
    const key = req.header('idempotency-key')?.trim().slice(0, MAX_KEY_LENGTH);
    if (!isIdempotent || !key || !req.user) return next.handle();

    const request = { key, actorKey: req.user.userId, method: req.method, path: req.path };
    const saved = await this.prisma.idempotencyKey.findUnique({
      where: { key_actorKey_method_path: request },
    });
    const isInProgress = conflict('IN_PROGRESS', 'This is already being saved');
    if (saved?.statusCode === IN_PROGRESS) throw isInProgress;
    if (saved) {
      res.status(saved.statusCode);
      return of(saved.responseBody);
    }

    const { id } = await this.prisma.idempotencyKey
      .create({
        data: {
          ...request,
          statusCode: IN_PROGRESS,
          responseBody: {},
          expiresAt: new Date(Date.now() + DAY_MS),
        },
      })
      .catch(replaceDuplicate(isInProgress));

    return next.handle().pipe(
      mergeMap((body) => from(this.saveAnswer(id, res.statusCode, body))),
      catchError((error) => from(this.release(id)).pipe(mergeMap(() => throwError(() => error)))),
    );
  }

  /** The work is done by now, so a failure here must not fail the request. */
  private async saveAnswer(id: string, statusCode: number, body: unknown): Promise<unknown> {
    await this.prisma.idempotencyKey
      .update({
        where: { id },
        data: { statusCode, responseBody: (body ?? {}) as Prisma.InputJsonValue },
      })
      .catch((error) => this.logger.error(`Could not save an answer: ${error}`));
    return body;
  }

  private async release(id: string): Promise<void> {
    await this.prisma.idempotencyKey
      .deleteMany({ where: { id } })
      .catch((error) => this.logger.error(`Could not free a key: ${error}`));
  }
}
