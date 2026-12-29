import { IsIn } from 'class-validator';
import { IsIsoDay } from '../common/utils/date.util';
import { ADMIN_REPORTS, OWNER_REPORTS, ReportType } from './reports.service';

export class ReportRangeDto {
  @IsIsoDay() from!: string;
  @IsIsoDay() to!: string;
}

export class OwnerReportParams {
  @IsIn(OWNER_REPORTS) type!: ReportType;
}

export class AdminReportParams {
  @IsIn(ADMIN_REPORTS) type!: ReportType;
}
