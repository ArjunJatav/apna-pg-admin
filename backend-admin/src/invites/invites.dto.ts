import {
  Equals,
  IsEmail,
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
import { IsIsoDay } from '../common/utils/date.util';
import { IsIndianPhone } from '../common/utils/phone.util';
import { Trim, TrimToNull } from '../common/utils/transform.util';

const MAX_AMOUNT = 10_000_000;

export class CreateInviteDto {
  @IsUUID() roomId!: string;
  @Trim() @IsString() @MinLength(2) @MaxLength(80) tenantName!: string;
  @IsIndianPhone() tenantPhone!: string;
  @IsInt() @Min(0) @Max(MAX_AMOUNT) monthlyRent!: number;
  @IsInt() @Min(0) @Max(MAX_AMOUNT) securityDeposit!: number;
  @IsIsoDay() joiningDate!: string;
}

export class ReviewInviteDto {
  @IsIn(['changes_requested', 'rejected']) status!: 'changes_requested' | 'rejected';
  @IsOptional() @TrimToNull() @IsString() @MaxLength(500) reviewNotes?: string | null;
}

export class SubmitApplicationDto {
  @Trim() @IsString() @MinLength(2) @MaxLength(80) fullName!: string;
  @IsIndianPhone() phone!: string;
  @IsOptional() @TrimToNull() @IsEmail() email?: string | null;
  @Trim() @IsString() @MinLength(5) @MaxLength(300) permanentAddress!: string;
  @Trim() @IsString() @MinLength(2) @MaxLength(60) city!: string;
  @Trim() @IsString() @MinLength(2) @MaxLength(60) state!: string;
  @Trim() @Matches(/^[1-9]\d{5}$/, { message: 'Enter a valid 6-digit pincode' }) pincode!: string;
  @IsIn(['Aadhaar', 'PAN', 'Passport', 'Driving License']) idType!: string;
  /** Never the whole number: only its last four characters are accepted. */
  @Trim()
  @Matches(/^[A-Za-z0-9]{4}$/, { message: 'Send only the last 4 characters' })
  idLast4!: string;
  @Trim() @IsString() @MinLength(2) @MaxLength(80) emergencyName!: string;
  @Trim() @IsString() @MinLength(2) @MaxLength(40) emergencyRelation!: string;
  @IsIndianPhone() emergencyPhone!: string;
  @IsIn(['Working', 'Student', 'Other']) occupationType!: string;
  @Trim() @IsString() @MinLength(2) @MaxLength(120) organizationName!: string;
  @IsOptional() @TrimToNull() @IsString() @MaxLength(20) vehicleNumber?: string | null;
  @IsOptional() @TrimToNull() @IsIn(['Veg', 'Non-Veg', 'Eggetarian']) foodPreference?:
    string | null;
  @Equals(true, { message: 'You need to accept the terms' }) consentAccepted!: boolean;
  @Trim() @IsString() @MinLength(2) @MaxLength(80) signatureName!: string;
}
