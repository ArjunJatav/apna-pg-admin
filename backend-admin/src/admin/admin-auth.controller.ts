import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AdminRole } from '@prisma/client';
import {
  AdminRoles,
  AdminRoute,
  CurrentAdmin,
  JwtAdminPayload,
  Public,
} from '../common/decorators/auth.decorators';
import { authRateLimit } from '../config/env';
import { AdminLoginDto, CreateAdminDto, UpdateAdminDto } from './admin.dto';
import { AdminAuthService } from './admin-auth.service';

@ApiTags('Super admin: sign-in and admins')
@AdminRoute()
@Controller('admin')
export class AdminAuthController {
  constructor(private readonly admins: AdminAuthService) {}

  @Public()
  @Throttle({ default: { limit: authRateLimit, ttl: 900_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('auth/login')
  login(@Body() dto: AdminLoginDto) {
    return this.admins.login(dto);
  }

  @Get('auth/me')
  me(@CurrentAdmin() admin: JwtAdminPayload) {
    return this.admins.me(admin.adminId);
  }

  @AdminRoles(AdminRole.super_admin)
  @Get('admins')
  list() {
    return this.admins.list();
  }

  @AdminRoles(AdminRole.super_admin)
  @Post('admins')
  create(@CurrentAdmin() admin: JwtAdminPayload, @Body() dto: CreateAdminDto) {
    return this.admins.create(admin.adminId, dto);
  }

  @AdminRoles(AdminRole.super_admin)
  @Patch('admins/:id')
  setActive(
    @CurrentAdmin() admin: JwtAdminPayload,
    @Param('id') id: string,
    @Body() dto: UpdateAdminDto,
  ) {
    return this.admins.setActive(admin.adminId, id, dto.isActive);
  }
}
