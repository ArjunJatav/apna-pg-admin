import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AdminRole } from '@prisma/client';
import {
  AdminRoles,
  AdminRoute,
  CurrentAdmin,
  JwtAdminPayload,
} from '../common/decorators/auth.decorators';
import { ListUsersQuery, UpdateKycDto, UpdatePropertyStatusDto, UpdateUserDto } from './admin.dto';
import { AdminUsersService } from './admin-users.service';

@ApiTags('Super admin: people and properties')
@AdminRoute()
@AdminRoles(AdminRole.operations)
@Controller('admin')
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  @AdminRoles(AdminRole.operations, AdminRole.support)
  @Get('users')
  list(@Query() query: ListUsersQuery) {
    return this.users.list(query);
  }

  @Patch('users/:id')
  setStatus(
    @CurrentAdmin() admin: JwtAdminPayload,
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.users.setStatus(admin.adminId, id, dto.status);
  }

  @HttpCode(HttpStatus.OK)
  @Post('users/:id/revoke-sessions')
  revokeSessions(@CurrentAdmin() admin: JwtAdminPayload, @Param('id') id: string) {
    return this.users.revokeSessions(admin.adminId, id);
  }

  @Get('users/:id/export')
  export(@CurrentAdmin() admin: JwtAdminPayload, @Param('id') id: string) {
    return this.users.export(admin.adminId, id);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('users/:id')
  delete(@CurrentAdmin() admin: JwtAdminPayload, @Param('id') id: string) {
    return this.users.delete(admin.adminId, id);
  }

  @HttpCode(HttpStatus.OK)
  @Post('users/:id/impersonate')
  impersonate(@CurrentAdmin() admin: JwtAdminPayload, @Param('id') id: string) {
    return this.users.impersonate(admin.adminId, id);
  }

  @Patch('properties/:id')
  setPropertyStatus(
    @CurrentAdmin() admin: JwtAdminPayload,
    @Param('id') id: string,
    @Body() dto: UpdatePropertyStatusDto,
  ) {
    return this.users.setPropertyStatus(admin.adminId, id, dto.status);
  }

  @AdminRoles(AdminRole.operations, AdminRole.support)
  @Patch('tenants/:id/kyc')
  setKyc(
    @CurrentAdmin() admin: JwtAdminPayload,
    @Param('id') id: string,
    @Body() dto: UpdateKycDto,
  ) {
    return this.users.setKyc(admin.adminId, id, dto);
  }
}
