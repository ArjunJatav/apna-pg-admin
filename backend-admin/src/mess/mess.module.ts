import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { MessController } from './mess.controller';
import { MessService } from './mess.service';

@Module({
  imports: [BillingModule],
  controllers: [MessController],
  providers: [MessService],
  exports: [MessService],
})
export class MessModule {}
