import {
  applyDecorators,
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AdminRole, UserRole } from '@prisma/client';
import { AdminJwtGuard } from '../guards/admin-auth.guard';
import { AdminRolesGuard } from '../guards/admin-roles.guard';
import { PropertyAccessGuard } from '../guards/property-access.guard';
import {
  ADMIN_ROLES_KEY,
  IDEMPOTENT_KEY,
  IS_ADMIN_ROUTE_KEY,
  IS_PUBLIC_KEY,
  JwtAdminPayload,
  JwtUserPayload,
  ROLES_KEY,
} from './auth.metadata';

export { JwtAdminPayload, JwtUserPayload } from './auth.metadata';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
export const Idempotent = () => SetMetadata(IDEMPOTENT_KEY, true);

/**
 * For controllers under `properties/:propertyId`. Only the owner of that
 * property gets through, so services never repeat the ownership check.
 */
export const OwnerOfProperty = () =>
  applyDecorators(ApiBearerAuth(), Roles(UserRole.owner), UseGuards(PropertyAccessGuard));

/** For super admin controllers, which use their own tokens. */
export const AdminRoute = () =>
  applyDecorators(
    ApiBearerAuth(),
    SetMetadata(IS_ADMIN_ROUTE_KEY, true),
    UseGuards(AdminJwtGuard, AdminRolesGuard),
  );

/** Roles allowed besides super_admin, who may always enter. */
export const AdminRoles = (...roles: AdminRole[]) => SetMetadata(ADMIN_ROLES_KEY, roles);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtUserPayload => ctx.switchToHttp().getRequest().user,
);

export const CurrentAdmin = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtAdminPayload => ctx.switchToHttp().getRequest().admin,
);
