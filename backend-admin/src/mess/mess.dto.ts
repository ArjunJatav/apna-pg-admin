import { Weekday } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Trim } from '../common/utils/transform.util';

export class CreateMessPlanDto {
  @Trim() @IsString() @MinLength(2) @MaxLength(60) name!: string;
  @IsInt() @Min(0) @Max(100_000) monthlyFee!: number;
  @IsOptional() @Trim() @IsString() @MaxLength(300) description?: string;
}

export class EnrollmentDto {
  @IsUUID() tenantId!: string;
  @IsUUID() planId!: string;
  @IsBoolean() isActive!: boolean;
}

export class MenuDayDto {
  @IsEnum(Weekday) day!: Weekday;
  @Trim() @IsString() @MaxLength(200) breakfast!: string;
  @Trim() @IsString() @MaxLength(200) lunch!: string;
  @Trim() @IsString() @MaxLength(200) snacks!: string;
  @Trim() @IsString() @MaxLength(200) dinner!: string;
}
