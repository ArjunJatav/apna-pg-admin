import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  Idempotent,
  JwtUserPayload,
  OwnerOfProperty,
} from '../common/decorators/auth.decorators';
import { CreateDepositDto } from './deposits.dto';
import { DepositsService } from './deposits.service';

@ApiTags('Deposits')
@OwnerOfProperty()
@Controller('properties/:propertyId/deposits')
export class DepositsController {
  constructor(private readonly deposits: DepositsService) {}

  @Get()
  list(@Param('propertyId') propertyId: string) {
    return this.deposits.list(propertyId);
  }

  @Idempotent()
  @Post()
  create(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Body() dto: CreateDepositDto,
  ) {
    return this.deposits.create(user.userId, propertyId, dto);
  }
}
