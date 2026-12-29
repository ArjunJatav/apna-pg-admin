import { PartialType } from '@nestjs/swagger';
import { PgType } from '@prisma/client';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Trim, TrimToNull } from '../common/utils/transform.util';

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const TIME_MESSAGE = 'Enter a time as HH:MM';

export class CreatePropertyDto {
  @Trim() @IsString() @MinLength(2) @MaxLength(80) name!: string;
  @Trim() @IsString() @MinLength(5) @MaxLength(200) address!: string;
  @Trim() @IsString() @MinLength(2) @MaxLength(60) city!: string;
  @Trim() @Matches(/^[1-9]\d{5}$/, { message: 'Enter a valid 6-digit pincode' }) pincode!: string;
  @IsOptional() @Trim() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @IsEnum(PgType) pgType?: PgType;
  @IsOptional() @TrimToNull() @IsString() @MaxLength(1000) rules?: string | null;
  @IsOptional()
  @TrimToNull()
  @Matches(/^[\w.-]+@[\w.-]+$/, { message: 'Enter a valid UPI ID' })
  upiId?: string | null;
  @IsOptional() @Matches(TIME_REGEX, { message: TIME_MESSAGE }) checkInTime?: string;
  @IsOptional() @Matches(TIME_REGEX, { message: TIME_MESSAGE }) checkOutTime?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(40) @IsString({ each: true }) amenities?: string[];
  @IsOptional() @IsLatitude() latitude?: number | null;
  @IsOptional() @IsLongitude() longitude?: number | null;
}

export class UpdatePropertyDto extends PartialType(CreatePropertyDto) {}
