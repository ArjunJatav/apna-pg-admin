import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_KEY, JwtAdminPayload } from '../decorators/auth.metadata';
import { PrismaService } from '../../prisma/prisma.service';
import { bearerToken } from '../utils/bearer.util';

@Injectable()
export class AdminJwtGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest();
    const token = bearerToken(req);
    const payload = await this.jwtService
      .verifyAsync<JwtAdminPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_ADMIN_SECRET'),
      })
      .catch(() => null);
    // Read again on every request, so a removed admin loses access at once.
    const admin =
      payload &&
      (await this.prisma.adminUser.findFirst({
        where: { id: payload.adminId, isActive: true },
        select: { id: true, email: true, role: true },
      }));
    if (!admin) {
      throw new UnauthorizedException('Your admin session has expired. Please sign in again');
    }
    req.admin = { adminId: admin.id, email: admin.email, role: admin.role };
    return true;
  }
}
