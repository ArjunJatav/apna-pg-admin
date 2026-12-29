import { Module } from '@nestjs/common';
import { AppConfigModule } from '../app-config/app-config.module';
import { AuthModule } from '../auth/auth.module';
import { ConsoleModule } from '../console/console.module';
import { ReportsModule } from '../reports/reports.module';
import { AdminAuthController } from './admin-auth.controller';
import { AdminAuthService } from './admin-auth.service';
import { AdminBillingController } from './admin-billing.controller';
import { AdminBillingService } from './admin-billing.service';
import { AdminOpsController } from './admin-ops.controller';
import { AdminOpsService } from './admin-ops.service';
import { AdminUsersController } from './admin-users.controller';
import { AdminUsersService } from './admin-users.service';

@Module({
  imports: [AuthModule, ConsoleModule, ReportsModule, AppConfigModule],
  controllers: [
    AdminAuthController,
    AdminUsersController,
    AdminBillingController,
    AdminOpsController,
  ],
  providers: [AdminAuthService, AdminUsersService, AdminBillingService, AdminOpsService],
})
export class AdminModule {}
