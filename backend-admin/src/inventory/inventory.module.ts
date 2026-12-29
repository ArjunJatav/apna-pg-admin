import { Module } from '@nestjs/common';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';

@Module({
  imports: [SubscriptionsModule],
  controllers: [InventoryController],
  providers: [InventoryService],
})
export class InventoryModule {}
