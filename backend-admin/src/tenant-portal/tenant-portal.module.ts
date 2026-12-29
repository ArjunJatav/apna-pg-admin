import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { ComplaintsModule } from '../complaints/complaints.module';
import { MessModule } from '../mess/mess.module';
import { NoticesModule } from '../notices/notices.module';
import { TenantPortalController } from './tenant-portal.controller';
import { TenantPortalService } from './tenant-portal.service';

@Module({
  imports: [BillingModule, ComplaintsModule, MessModule, NoticesModule],
  controllers: [TenantPortalController],
  providers: [TenantPortalService],
})
export class TenantPortalModule {}
