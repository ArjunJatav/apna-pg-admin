import { PaymentMode } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { IsIsoDay, IsMonth } from '../common/utils/date.util';
import { Trim } from '../common/utils/transform.util';

const MAX_AMOUNT = 10_000_000;

export class MonthDto {
  @IsMonth() month!: string;
}

export class RecordPaymentDto {
  @IsUUID() tenantId!: string;
  @IsMonth() month!: string;
  /** The whole balance when left out. */
  @IsOptional() @IsInt() @Min(1) @Max(MAX_AMOUNT) amount?: number;
  @IsEnum(PaymentMode) mode!: PaymentMode;
  /** Added to the bill before the payment is counted. */
  @IsOptional() @IsInt() @Min(0) @Max(MAX_AMOUNT) lateFee?: number;
  /** UPI or bank transaction number. */
  @IsOptional() @Trim() @IsString() @MaxLength(80) reference?: string;
  /** Today when left out. */
  @IsOptional() @IsIsoDay() receivedOn?: string;
}

export class VoidPaymentsDto {
  @IsUUID() tenantId!: string;
  @IsMonth() month!: string;
}
