import { OtpPurpose, UserRole } from '@prisma/client';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PASSWORD_RULE_MESSAGE, PASSWORD_RULE_REGEX } from '../common/utils/password.util';
import { IsIndianPhone } from '../common/utils/phone.util';
import { Trim, TrimToNull } from '../common/utils/transform.util';

const OTP_REGEX = /^\d{6}$/;
const OTP_MESSAGE = 'Enter the 6-digit code';
const UPI_REGEX = /^[\w.-]+@[\w.-]+$/;

export class SendOtpDto {
  @IsIndianPhone() phone!: string;
  @IsEnum(OtpPurpose) purpose!: OtpPurpose;
}

export class OtpLoginDto {
  @IsIndianPhone() phone!: string;
  @Trim() @Matches(OTP_REGEX, { message: OTP_MESSAGE }) code!: string;
}

export class RegisterOwnerDto {
  @Trim() @IsString() @MinLength(2) @MaxLength(80) name!: string;
  @Trim() @IsString() @MinLength(2) @MaxLength(80) organization!: string;
  @Trim() @IsEmail() email!: string;
  @IsIndianPhone() phone!: string;
  @Matches(PASSWORD_RULE_REGEX, { message: PASSWORD_RULE_MESSAGE }) password!: string;
  /** The code sent with purpose `verify`. */
  @Trim() @Matches(OTP_REGEX, { message: OTP_MESSAGE }) otpCode!: string;
}

export class LoginDto {
  /** Email or Indian mobile number. */
  @Trim() @IsString() @MinLength(3) identifier!: string;
  @IsString() password!: string;
  @IsOptional() @IsBoolean() rememberMe?: boolean;
}

export class RefreshTokenDto {
  @IsString() refreshToken!: string;
}

export class ResetPasswordDto {
  @IsIndianPhone() phone!: string;
  /** The code sent with purpose `reset`. */
  @Trim() @Matches(OTP_REGEX, { message: OTP_MESSAGE }) code!: string;
  @Matches(PASSWORD_RULE_REGEX, { message: PASSWORD_RULE_MESSAGE }) newPassword!: string;
}

export class ChangePasswordDto {
  @IsString() currentPassword!: string;
  @Matches(PASSWORD_RULE_REGEX, { message: PASSWORD_RULE_MESSAGE }) newPassword!: string;
}

export class OnboardingDto {
  @Trim() @IsString() @MinLength(2) @MaxLength(80) name!: string;
  @IsEnum(UserRole) role!: UserRole;
  @IsOptional()
  @TrimToNull()
  @Matches(UPI_REGEX, { message: 'Enter a valid UPI ID' })
  upiId?: string | null;
}

export class UpdateProfileDto {
  @IsOptional() @Trim() @IsString() @MinLength(2) @MaxLength(80) name?: string;
  @IsOptional() @TrimToNull() @IsEmail() email?: string | null;
  @IsOptional() @TrimToNull() @IsString() @MaxLength(80) organization?: string | null;
  @IsOptional()
  @TrimToNull()
  @Matches(UPI_REGEX, { message: 'Enter a valid UPI ID' })
  upiId?: string | null;
}
