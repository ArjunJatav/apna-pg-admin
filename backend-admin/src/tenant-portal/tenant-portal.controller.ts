import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import {
  CurrentUser,
  Idempotent,
  JwtUserPayload,
  Roles,
} from '../common/decorators/auth.decorators';
import { CreateComplaintDto } from '../complaints/complaints.dto';
import { TenantPortalService } from './tenant-portal.service';

@ApiTags('Tenant app')
@ApiBearerAuth()
@Roles(UserRole.tenant)
@Controller('tenant')
export class TenantPortalController {
  constructor(private readonly portal: TenantPortalService) {}

  @Get('profile')
  profile(@CurrentUser() user: JwtUserPayload) {
    return this.portal.profile(user.userId);
  }

  @Get('invoices')
  invoices(@CurrentUser() user: JwtUserPayload) {
    return this.portal.invoices(user.userId);
  }

  @Get('complaints')
  complaints(@CurrentUser() user: JwtUserPayload) {
    return this.portal.listComplaints(user.userId);
  }

  @Idempotent()
  @Post('complaints')
  createComplaint(@CurrentUser() user: JwtUserPayload, @Body() dto: CreateComplaintDto) {
    return this.portal.createComplaint(user.userId, dto);
  }

  @Get('notices')
  notices(@CurrentUser() user: JwtUserPayload) {
    return this.portal.listNotices(user.userId);
  }

  @Get('mess-menu')
  messMenu(@CurrentUser() user: JwtUserPayload) {
    return this.portal.messMenu(user.userId);
  }
}
