import { Controller, Get, Header, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser, JwtUserPayload, Roles } from '../common/decorators/auth.decorators';
import { OwnerReportParams, ReportRangeDto } from './reports.dto';
import { ReportsService } from './reports.service';

@ApiTags('Reports')
@ApiBearerAuth()
@Roles(UserRole.owner)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Get(':type')
  download(
    @CurrentUser() user: JwtUserPayload,
    @Param() { type }: OwnerReportParams,
    @Query() range: ReportRangeDto,
  ) {
    return this.reports.build(type, { ownerId: user.userId }, range);
  }
}
