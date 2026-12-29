import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  Idempotent,
  JwtUserPayload,
  OwnerOfProperty,
} from '../common/decorators/auth.decorators';
import { PostBillDto, PreviewSplitDto } from './electricity.dto';
import { ElectricityService } from './electricity.service';

@ApiTags('Electricity')
@OwnerOfProperty()
@Controller('properties/:propertyId/electricity-bills')
export class ElectricityController {
  constructor(private readonly electricity: ElectricityService) {}

  @Get()
  list(@Param('propertyId') propertyId: string) {
    return this.electricity.list(propertyId);
  }

  @HttpCode(HttpStatus.OK)
  @Post('preview')
  preview(@Param('propertyId') propertyId: string, @Body() dto: PreviewSplitDto) {
    return this.electricity.preview(propertyId, dto);
  }

  @Idempotent()
  @Post()
  post(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId') propertyId: string,
    @Body() dto: PostBillDto,
  ) {
    return this.electricity.post(user.userId, propertyId, dto);
  }
}
