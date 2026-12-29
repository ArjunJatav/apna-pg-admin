import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { ElectricityController } from './electricity.controller';
import { ElectricityService } from './electricity.service';

@Module({
  imports: [BillingModule],
  controllers: [ElectricityController],
  providers: [ElectricityService],
})
export class ElectricityModule {}
