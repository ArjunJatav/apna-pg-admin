import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_ADMIN_ROUTE_KEY, IS_PUBLIC_KEY, JwtUserPayload } from '../decorators/auth.metadata';
import { bearerToken } from '../utils/bearer.util';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (
      this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets) ||
      this.reflector.getAllAndOverride<boolean>(IS_ADMIN_ROUTE_KEY, targets)
    ) {
      return true;
    }

    const req = context.switchToHttp().getRequest();
    const token = bearerToken(req);
    let payload: JwtUserPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtUserPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Your session has expired. Please sign in again');
    }
    if (payload.isImpersonated && req.method !== 'GET') {
      throw new ForbiddenException('This is a read-only view. Changes are disabled');
    }
    req.user = payload;
    return true;
  }
}
