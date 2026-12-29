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
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { OwnerOfProperty } from '../common/decorators/auth.decorators';
import { CreateNoticeDto, UpdateNoticeDto } from './notices.dto';
import { NoticesService } from './notices.service';

@ApiTags('Notices')
@OwnerOfProperty()
@Controller('properties/:propertyId/notices')
export class NoticesController {
  constructor(private readonly notices: NoticesService) {}

  @Get()
  list(@Param('propertyId') propertyId: string) {
    return this.notices.list(propertyId);
  }

  @Post()
  create(@Param('propertyId') propertyId: string, @Body() dto: CreateNoticeDto) {
    return this.notices.create(propertyId, dto);
  }

  @Patch(':id')
  update(
    @Param('propertyId') propertyId: string,
    @Param('id') id: string,
    @Body() dto: UpdateNoticeDto,
  ) {
    return this.notices.update(propertyId, id, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  delete(@Param('propertyId') propertyId: string, @Param('id') id: string) {
    return this.notices.delete(propertyId, id);
  }
}
