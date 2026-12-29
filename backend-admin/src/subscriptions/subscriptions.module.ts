import { Module } from '@nestjs/common';
import { RazorpayClient } from './razorpay.client';
import { SubscriptionsController, WebhooksController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';

@Module({
  controllers: [SubscriptionsController, WebhooksController],
  providers: [SubscriptionsService, RazorpayClient],
  exports: [SubscriptionsService],
})
export class SubscriptionsModule {}
