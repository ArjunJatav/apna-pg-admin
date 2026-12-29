import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  Idempotent,
  JwtUserPayload,
  OwnerOfProperty,
} from '../common/decorators/auth.decorators';
import { MonthDto, RecordPaymentDto, VoidPaymentsDto } from './billing.dto';
import { BillingService } from './billing.service';

@ApiTags('Rent')
@OwnerOfProperty()
@Controller('properties/:propertyId')
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get('invoices')
  list(@Param('propertyId') propertyId: string, @Query() query: MonthDto) {
    return this.billing.list(propertyId, query);
  }

  @HttpCode(HttpStatus.OK)
  @Post('invoices/generate')
  generate(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Body() dto: MonthDto,
  ) {
    return this.billing.generateMonth(user.userId, propertyId, dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('invoices/:id/remind')
  remind(@Param('propertyId') propertyId: string, @Param('id') id: string) {
    return this.billing.remind(propertyId, id);
  }

  @Get('tenants/:tenantId/invoices')
  listForTenant(@Param('propertyId') propertyId: string, @Param('tenantId') tenantId: string) {
    return this.billing.listForTenant(tenantId, propertyId);
  }

  @Idempotent()
  @Post('payments')
  recordPayment(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Body() dto: RecordPaymentDto,
  ) {
    return this.billing.recordPayment(user.userId, propertyId, dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('payments/void')
  voidPayments(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Body() dto: VoidPaymentsDto,
  ) {
    return this.billing.voidPayments(user.userId, propertyId, dto);
  }
}
