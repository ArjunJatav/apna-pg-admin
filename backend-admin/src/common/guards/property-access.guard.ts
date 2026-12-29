import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PropertyStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

/** Allows only the owner of `:propertyId`; an archived property is read-only. */
@Injectable()
export class PropertyAccessGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const property = await this.prisma.property.findFirst({
      where: { id: req.params.propertyId, ownerId: req.user.userId },
      select: { status: true },
    });
    // The same answer for "not yours" and "does not exist".
    if (!property) throw new NotFoundException('Property not found');
    if (property.status === PropertyStatus.archived && req.method !== 'GET') {
      throw new ForbiddenException({
        code: 'PROPERTY_ARCHIVED',
        message: 'This property is archived. Restore it to make changes',
      });
    }
    return true;
  }
}
