import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AdminRole } from '@prisma/client';
import {
  AdminRoles,
  AdminRoute,
  CurrentAdmin,
  JwtAdminPayload,
} from '../common/decorators/auth.decorators';
import { ExtendSubscriptionDto, RefundDto, SaasPlanDto, UpdateSubscriptionDto } from './admin.dto';
import { AdminBillingService } from './admin-billing.service';

@ApiTags('Super admin: plans and payments')
@AdminRoute()
@AdminRoles(AdminRole.operations)
@Controller('admin')
export class AdminBillingController {
  constructor(private readonly billing: AdminBillingService) {}

  @Get('saas-plans')
  listPlans() {
    return this.billing.listPlans();
  }

  @Post('saas-plans')
  createPlan(@CurrentAdmin() admin: JwtAdminPayload, @Body() dto: SaasPlanDto) {
    return this.billing.createPlan(admin.adminId, dto);
  }

  @Put('saas-plans/:id')
  updatePlan(
    @CurrentAdmin() admin: JwtAdminPayload,
    @Param('id') id: string,
    @Body() dto: SaasPlanDto,
  ) {
    return this.billing.updatePlan(admin.adminId, id, dto);
  }

  @Get('subscriptions')
  listSubscriptions() {
    return this.billing.listSubscriptions();
  }

  @HttpCode(HttpStatus.OK)
  @Post('subscriptions/:ownerId/extend')
  extend(
    @CurrentAdmin() admin: JwtAdminPayload,
    @Param('ownerId') ownerId: string,
    @Body() dto: ExtendSubscriptionDto,
  ) {
    return this.billing.extend(admin.adminId, ownerId, dto);
  }

  @Patch('subscriptions/:ownerId')
  setStatus(
    @CurrentAdmin() admin: JwtAdminPayload,
    @Param('ownerId') ownerId: string,
    @Body() dto: UpdateSubscriptionDto,
  ) {
    return this.billing.setSubscriptionStatus(admin.adminId, ownerId, dto.status);
  }

  @Get('payments')
  listPayments() {
    return this.billing.listPayments();
  }

  @HttpCode(HttpStatus.OK)
  @Post('payments/:id/refund')
  refund(@CurrentAdmin() admin: JwtAdminPayload, @Param('id') id: string, @Body() dto: RefundDto) {
    return this.billing.refund(admin.adminId, id, dto.note);
  }
}
