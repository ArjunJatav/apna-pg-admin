import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { OwnerOfProperty } from '../common/decorators/auth.decorators';
import { UpdateComplaintDto } from './complaints.dto';
import { ComplaintsService } from './complaints.service';

@ApiTags('Complaints')
@OwnerOfProperty()
@Controller('properties/:propertyId/complaints')
export class ComplaintsController {
  constructor(private readonly complaints: ComplaintsService) {}

  @Get()
  list(@Param('propertyId') propertyId: string) {
    return this.complaints.list(propertyId);
  }

  @Patch(':id')
  update(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: UpdateComplaintDto,
  ) {
    return this.complaints.update(propertyId, id, dto);
  }
}
