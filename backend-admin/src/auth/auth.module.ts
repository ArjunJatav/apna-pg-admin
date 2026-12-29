import { Module } from '@nestjs/common';
import { SmsService } from '../sms/sms.service';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OtpService } from './otp.service';
import { TokenService } from './token.service';

@Module({
  imports: [SubscriptionsModule],
  controllers: [AuthController],
  providers: [AuthService, OtpService, TokenService, SmsService],
  exports: [TokenService],
})
export class AuthModule {}
