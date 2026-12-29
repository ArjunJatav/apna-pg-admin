import { Body, Controller, Get, Header, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AdminRole } from '@prisma/client';
import { AppConfigService } from '../app-config/app-config.service';
import {
  AdminRoles,
  AdminRoute,
  CurrentAdmin,
  JwtAdminPayload,
} from '../common/decorators/auth.decorators';
import { ConsoleService } from '../console/console.service';
import { AdminReportParams, ReportRangeDto } from '../reports/reports.dto';
import { ReportsService } from '../reports/reports.service';
import {
  CreateBroadcastDto,
  ListTicketsQuery,
  PageQuery,
  UpdateSettingsDto,
  UpdateTicketDto,
} from './admin.dto';
import { AdminOpsService } from './admin-ops.service';

@ApiTags('Super admin: platform')
@AdminRoute()
@AdminRoles(AdminRole.operations)
@Controller('admin')
export class AdminOpsController {
  constructor(
    private readonly ops: AdminOpsService,
    private readonly consoleData: ConsoleService,
    private readonly reports: ReportsService,
    private readonly settings: AppConfigService,
  ) {}

  @AdminRoles(AdminRole.operations, AdminRole.support)
  @Get('stats')
  stats() {
    return this.ops.stats();
  }

  @AdminRoles(AdminRole.operations, AdminRole.support)
  @Get('console')
  console() {
    return this.consoleData.getDataset({});
  }

  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Get('reports/:type')
  report(@Param() { type }: AdminReportParams, @Query() range: ReportRangeDto) {
    return this.reports.build(type, {}, range);
  }

  @Get('broadcasts')
  listBroadcasts() {
    return this.ops.listBroadcasts();
  }

  @Post('broadcasts')
  sendBroadcast(@CurrentAdmin() admin: JwtAdminPayload, @Body() dto: CreateBroadcastDto) {
    return this.ops.sendBroadcast(admin.adminId, dto);
  }

  @AdminRoles(AdminRole.operations, AdminRole.support)
  @Get('tickets')
  listTickets(@Query() query: ListTicketsQuery) {
    return this.ops.listTickets(query);
  }

  @AdminRoles(AdminRole.operations, AdminRole.support)
  @Patch('tickets/:id')
  updateTicket(
    @CurrentAdmin() admin: JwtAdminPayload,
    @Param('id') id: string,
    @Body() dto: UpdateTicketDto,
  ) {
    return this.ops.updateTicket(admin.adminId, id, dto);
  }

  @Get('settings')
  getSettings() {
    return this.settings.get();
  }

  @AdminRoles(AdminRole.super_admin)
  @Put('settings')
  updateSettings(@CurrentAdmin() admin: JwtAdminPayload, @Body() dto: UpdateSettingsDto) {
    return this.ops.updateSettings(admin.adminId, dto);
  }

  @AdminRoles(AdminRole.super_admin)
  @Get('audit-logs')
  auditLogs(@Query() query: PageQuery) {
    return this.ops.listAuditLogs(query);
  }
}
