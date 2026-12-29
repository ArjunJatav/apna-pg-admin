import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { JwtUserPayload, ROLES_KEY } from '../decorators/auth.metadata';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;

    const user: JwtUserPayload | undefined = context.switchToHttp().getRequest().user;
    if (!user?.role || !required.includes(user.role)) {
      throw new ForbiddenException('Your account cannot do this');
    }
    return true;
  }
}
