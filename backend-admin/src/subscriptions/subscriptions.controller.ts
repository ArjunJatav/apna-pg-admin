import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';
import { CurrentUser, JwtUserPayload, Public, Roles } from '../common/decorators/auth.decorators';
import { CreateOrderDto, VerifyPaymentDto } from './subscriptions.dto';
import { SubscriptionsService } from './subscriptions.service';

@ApiTags('Subscription')
@ApiBearerAuth()
@Roles(UserRole.owner)
@Controller('subscription')
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get()
  get(@CurrentUser() user: JwtUserPayload) {
    return this.subscriptions.getForOwner(user.userId);
  }

  @Get('plans')
  plans() {
    return this.subscriptions.listPlans();
  }

  @Post('orders')
  createOrder(@CurrentUser() user: JwtUserPayload, @Body() dto: CreateOrderDto) {
    return this.subscriptions.createOrder(user.userId, dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('verify')
  verify(@CurrentUser() user: JwtUserPayload, @Body() dto: VerifyPaymentDto) {
    return this.subscriptions.verifyPayment(user.userId, dto);
  }
}

@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Public()
  @ApiExcludeEndpoint()
  @HttpCode(HttpStatus.OK)
  @Post('razorpay')
  razorpay(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature?: string,
  ) {
    return this.subscriptions.handleWebhook(req.rawBody, signature);
  }
}
