import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { IsBoolean, IsOptional } from 'class-validator';
import {
  CurrentUser,
  JwtUserPayload,
  OwnerOfProperty,
  Roles,
} from '../common/decorators/auth.decorators';
import { ToBoolean } from '../common/utils/transform.util';
import { CreatePropertyDto, UpdatePropertyDto } from './properties.dto';
import { PropertiesService } from './properties.service';

class ListPropertiesQuery {
  @IsOptional() @ToBoolean() @IsBoolean() includeArchived?: boolean;
}

@ApiTags('Properties')
@ApiBearerAuth()
@Roles(UserRole.owner)
@Controller('properties')
export class PropertiesController {
  constructor(private readonly properties: PropertiesService) {}

  @Get()
  list(@CurrentUser() user: JwtUserPayload, @Query() query: ListPropertiesQuery) {
    return this.properties.list(user.userId, query.includeArchived ?? false);
  }

  @Post()
  create(@CurrentUser() user: JwtUserPayload, @Body() dto: CreatePropertyDto) {
    return this.properties.create(user.userId, dto);
  }

  @OwnerOfProperty()
  @Patch(':propertyId')
  update(@Param('propertyId') propertyId: string, @Body() dto: UpdatePropertyDto) {
    return this.properties.update(propertyId, dto);
  }

  // These two check the owner themselves: the shared guard keeps an archived
  // property read-only, which would also block restoring it.
  @HttpCode(HttpStatus.OK)
  @Post(':propertyId/archive')
  archive(@CurrentUser() user: JwtUserPayload, @Param('propertyId') propertyId: string) {
    return this.properties.archive(user.userId, propertyId);
  }

  @HttpCode(HttpStatus.OK)
  @Post(':propertyId/restore')
  restore(@CurrentUser() user: JwtUserPayload, @Param('propertyId') propertyId: string) {
    return this.properties.restore(user.userId, propertyId);
  }
}
