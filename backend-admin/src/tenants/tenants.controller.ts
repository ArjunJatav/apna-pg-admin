import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  Idempotent,
  JwtUserPayload,
  OwnerOfProperty,
} from '../common/decorators/auth.decorators';
import { CreateTenantDto, MoveOutDto, SetTenantKycDto } from './tenants.dto';
import { TenantsService } from './tenants.service';

@ApiTags('Tenants')
@OwnerOfProperty()
@Controller('properties/:propertyId/tenants')
export class TenantsController {
  constructor(private readonly tenants: TenantsService) {}

  @Get()
  list(@Param('propertyId') propertyId: string) {
    return this.tenants.list(propertyId);
  }

  @Idempotent()
  @Post()
  create(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Body() dto: CreateTenantDto,
  ) {
    return this.tenants.create(user.userId, propertyId, dto);
  }

  @Get(':id')
  get(@Param('propertyId') propertyId: string, @Param('id') id: string) {
    return this.tenants.get(propertyId, id);
  }

  @HttpCode(HttpStatus.OK)
  @Post(':id/check-in')
  checkIn(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
  ) {
    return this.tenants.checkIn(user.userId, propertyId, id);
  }

  @HttpCode(HttpStatus.OK)
  @Post(':id/move-out')
  moveOut(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: MoveOutDto,
  ) {
    return this.tenants.moveOut(user.userId, propertyId, id, dto.moveOutDate);
  }

  /** The owner has seen the tenant's ID card in person. */
  @Patch(':id/kyc')
  setKyc(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: SetTenantKycDto,
  ) {
    return this.tenants.setKyc(user.userId, propertyId, id, dto.status);
  }
}
