import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { MonthDto } from '../billing/billing.dto';
import { OwnerOfProperty } from '../common/decorators/auth.decorators';
import { CreateMessPlanDto, EnrollmentDto, MenuDayDto } from './mess.dto';
import { MessService } from './mess.service';

@ApiTags('Mess')
@OwnerOfProperty()
@Controller('properties/:propertyId/mess')
export class MessController {
  constructor(private readonly mess: MessService) {}

  @Get()
  overview(@Param('propertyId') propertyId: string) {
    return this.mess.overview(propertyId);
  }

  @Post('plans')
  createPlan(@Param('propertyId') propertyId: string, @Body() dto: CreateMessPlanDto) {
    return this.mess.createPlan(propertyId, dto);
  }

  @Put('enrollments')
  setEnrollment(@Param('propertyId') propertyId: string, @Body() dto: EnrollmentDto) {
    return this.mess.setEnrollment(propertyId, dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('charges')
  chargeMonth(@Param('propertyId') propertyId: string, @Body() dto: MonthDto) {
    return this.mess.chargeMonth(propertyId, dto);
  }

  @Put('menu')
  setMenuDay(@Param('propertyId') propertyId: string, @Body() dto: MenuDayDto) {
    return this.mess.setMenuDay(propertyId, dto);
  }
}
