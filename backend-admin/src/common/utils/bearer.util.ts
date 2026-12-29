import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';

/** The token from an `Authorization: Bearer` header, or a 401. */
export function bearerToken(req: Request): string {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new UnauthorizedException('Please sign in to continue');
  }
  return header.slice('Bearer '.length).trim();
}
