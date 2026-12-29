import {
  AdminRole,
  KycStatus,
  PropertyStatus,
  SubscriptionStatus,
  TicketStatus,
  UserRole,
  UserStatus,
} from '@prisma/client';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PASSWORD_RULE_MESSAGE, PASSWORD_RULE_REGEX } from '../common/utils/password.util';
import { Trim, TrimToNull } from '../common/utils/transform.util';

export class AdminLoginDto {
  @Trim() @IsEmail() email!: string;
  @IsString() password!: string;
  /** The 6-digit code from an authenticator app. */
  @Trim() @Matches(/^\d{6}$/, { message: 'Enter the 6-digit code' }) totpCode!: string;
}

export class PageQuery {
  @IsOptional() @IsInt() @Min(1) page?: number;
  @IsOptional() @IsInt() @Min(1) @Max(100) limit?: number;
}

export class ListUsersQuery extends PageQuery {
  /** Name, phone or email. */
  @IsOptional() @Trim() @IsString() @MaxLength(80) search?: string;
  @IsOptional() @IsEnum(UserRole) role?: UserRole;
  @IsOptional() @IsEnum(UserStatus) status?: UserStatus;
}

export class UpdateUserDto {
  @IsEnum(UserStatus) status!: UserStatus;
}

export class UpdatePropertyStatusDto {
  @IsEnum(PropertyStatus) status!: PropertyStatus;
}

export class UpdateKycDto {
  @IsEnum(KycStatus) status!: KycStatus;
  /** Why it was rejected; the owner and the tenant see it. */
  @IsOptional() @TrimToNull() @IsString() @MaxLength(300) reason?: string | null;
}

export class SaasPlanDto {
  @Trim()
  @Matches(/^[a-z][a-z0-9_-]{1,29}$/, { message: 'Use small letters and digits' })
  code!: string;
  @Trim() @IsString() @MinLength(2) @MaxLength(40) name!: string;
  @IsInt() @Min(0) @Max(1_000_000) monthlyPrice!: number;
  /** Null means unlimited. */
  @IsOptional() @IsInt() @Min(1) @Max(1_000_000) bedLimit?: number | null;
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  features!: string[];
  @IsBoolean() isActive!: boolean;
}

export class ExtendSubscriptionDto {
  @IsUUID() planId!: string;
  @IsInt() @Min(1) @Max(36) months!: number;
}

export class UpdateSubscriptionDto {
  @IsIn([SubscriptionStatus.active, SubscriptionStatus.past_due, SubscriptionStatus.cancelled])
  status!: SubscriptionStatus;
}

export class RefundDto {
  @Trim() @IsString() @MinLength(3) @MaxLength(500) note!: string;
}

export class CreateBroadcastDto {
  @Trim() @IsString() @MinLength(2) @MaxLength(120) title!: string;
  @Trim() @IsString() @MinLength(3) @MaxLength(1000) body!: string;
  /** Leave out to reach owners and tenants. */
  @IsOptional() @IsEnum(UserRole) targetRole?: UserRole;
  /** Only people with a property, or a stay, in this city. */
  @IsOptional() @TrimToNull() @IsString() @MaxLength(60) targetCity?: string | null;
}

export class ListTicketsQuery {
  @IsOptional() @IsEnum(TicketStatus) status?: TicketStatus;
}

export class UpdateTicketDto {
  @IsOptional() @IsEnum(TicketStatus) status?: TicketStatus;
  @IsOptional() @TrimToNull() @IsString() @MaxLength(2000) replyNote?: string | null;
}

export class UpdateSettingsDto {
  @IsOptional() @TrimToNull() @IsString() @MaxLength(200) maintenanceBanner?: string | null;
}

export class CreateAdminDto {
  @Trim() @IsString() @MinLength(2) @MaxLength(80) name!: string;
  @Trim() @IsEmail() email!: string;
  @Matches(PASSWORD_RULE_REGEX, { message: PASSWORD_RULE_MESSAGE }) password!: string;
  @IsEnum(AdminRole) role!: AdminRole;
}

export class UpdateAdminDto {
  @IsBoolean() isActive!: boolean;
}
