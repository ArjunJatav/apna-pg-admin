import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser, JwtUserPayload, Roles } from '../common/decorators/auth.decorators';
import { ConsoleService } from './console.service';

@ApiTags('Web console')
@ApiBearerAuth()
@Roles(UserRole.owner)
@Controller('console')
export class ConsoleController {
  constructor(private readonly console: ConsoleService) {}

  @Get()
  get(@CurrentUser() user: JwtUserPayload) {
    return this.console.getDataset({ ownerId: user.userId });
  }
}
