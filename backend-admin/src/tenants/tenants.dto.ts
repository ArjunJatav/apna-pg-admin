import { KycStatus } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { IsIsoDay } from '../common/utils/date.util';
import { IsIndianPhone } from '../common/utils/phone.util';
import { Trim, TrimToNull } from '../common/utils/transform.util';

const MAX_AMOUNT = 10_000_000;

export class CreateTenantDto {
  @Trim() @IsString() @MinLength(2) @MaxLength(80) fullName!: string;
  @IsIndianPhone() phone!: string;
  /** Send this, or `roomId` with `bedNumber`. */
  @IsOptional() @IsUUID() bedId?: string;
  @ValidateIf((dto: CreateTenantDto) => !dto.bedId) @IsUUID() roomId?: string;
  @ValidateIf((dto: CreateTenantDto) => !dto.bedId) @IsInt() @Min(1) bedNumber?: number;
  @IsInt() @Min(0) @Max(MAX_AMOUNT) monthlyRent!: number;
  @IsOptional() @IsInt() @Min(0) @Max(MAX_AMOUNT) securityDeposit?: number;
  /** A future date reserves the bed until then. */
  @IsIsoDay() joiningDate!: string;
  @IsOptional() @TrimToNull() @IsIsoDay() moveOutDate?: string | null;
  @IsOptional() @TrimToNull() @IsString() @MaxLength(40) idType?: string | null;
  @IsOptional()
  @TrimToNull()
  @Matches(/^[A-Za-z0-9]{4}$/, { message: 'Enter only the last 4 characters' })
  idLast4?: string | null;
  @IsOptional() @TrimToNull() @IsString() @MaxLength(80) emergencyContactName?: string | null;
  @IsOptional() @TrimToNull() @IsIndianPhone() emergencyContactPhone?: string | null;
}

export class MoveOutDto {
  /** Today when left out. A future date plans the move-out. */
  @IsOptional() @IsIsoDay() moveOutDate?: string;
}

export class SetTenantKycDto {
  @IsEnum(KycStatus) status!: KycStatus;
}
