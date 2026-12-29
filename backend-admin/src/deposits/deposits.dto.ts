import { DepositType } from '@prisma/client';
import { IsEnum, IsInt, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { Trim } from '../common/utils/transform.util';

export class CreateDepositDto {
  @IsUUID() tenantId!: string;
  @IsEnum(DepositType) type!: DepositType;
  @IsInt() @Min(1) @Max(10_000_000) amount!: number;
  @Trim() @IsString() @MaxLength(200) reason!: string;
}
