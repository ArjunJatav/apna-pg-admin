import { Body, Controller, Get, HttpCode, HttpStatus, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, JwtUserPayload, Public } from '../common/decorators/auth.decorators';
import { authRateLimit } from '../config/env';
import {
  ChangePasswordDto,
  LoginDto,
  OnboardingDto,
  OtpLoginDto,
  RefreshTokenDto,
  RegisterOwnerDto,
  ResetPasswordDto,
  SendOtpDto,
  UpdateProfileDto,
} from './auth.dto';
import { AuthService } from './auth.service';
import { OtpService } from './otp.service';
import { TokenService } from './token.service';

/** Sign-in routes allow few attempts per address, to slow down guessing. */
const LimitedAttempts = () => Throttle({ default: { limit: authRateLimit, ttl: 900_000 } });

@ApiTags('Auth')
@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly otp: OtpService,
    private readonly tokens: TokenService,
  ) {}

  @Public()
  @LimitedAttempts()
  @HttpCode(HttpStatus.OK)
  @Post('auth/otp/send')
  sendOtp(@Body() dto: SendOtpDto) {
    return this.otp.send(dto.phone, dto.purpose);
  }

  @Public()
  @LimitedAttempts()
  @HttpCode(HttpStatus.OK)
  @Post('auth/otp/login')
  loginWithOtp(@Body() dto: OtpLoginDto) {
    return this.auth.loginWithOtp(dto);
  }

  @Public()
  @LimitedAttempts()
  @Post('auth/register')
  register(@Body() dto: RegisterOwnerDto) {
    return this.auth.register(dto);
  }

  @Public()
  @LimitedAttempts()
  @HttpCode(HttpStatus.OK)
  @Post('auth/login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('auth/refresh')
  refresh(@Body() dto: RefreshTokenDto) {
    return this.tokens.rotate(dto.refreshToken);
  }

  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('auth/logout')
  logout(@Body() dto: RefreshTokenDto) {
    return this.tokens.revoke(dto.refreshToken);
  }

  @Public()
  @LimitedAttempts()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('auth/password/reset')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto);
  }

  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('auth/password/change')
  changePassword(@CurrentUser() user: JwtUserPayload, @Body() dto: ChangePasswordDto) {
    return this.auth.changePassword(user.userId, dto);
  }

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: JwtUserPayload) {
    return this.auth.me(user.userId);
  }

  @ApiBearerAuth()
  @Patch('me')
  updateProfile(@CurrentUser() user: JwtUserPayload, @Body() dto: UpdateProfileDto) {
    return this.auth.updateProfile(user.userId, dto);
  }

  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @Post('me/onboarding')
  completeOnboarding(@CurrentUser() user: JwtUserPayload, @Body() dto: OnboardingDto) {
    return this.auth.completeOnboarding(user.userId, dto);
  }
}
