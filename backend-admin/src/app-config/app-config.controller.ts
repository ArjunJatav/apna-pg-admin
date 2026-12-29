import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';
import { AppConfigService } from './app-config.service';

@ApiTags('App')
@Public()
@Controller()
export class AppConfigController {
  constructor(
    private readonly settings: AppConfigService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('app-config')
  get() {
    return this.settings.get();
  }

  /** For uptime checks; fails when the database is not reachable. */
  @Get('health')
  async health() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok' };
  }
}
