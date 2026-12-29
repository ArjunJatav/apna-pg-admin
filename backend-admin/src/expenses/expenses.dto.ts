import { PartialType } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { IsIsoDay } from '../common/utils/date.util';
import { Trim, TrimToNull } from '../common/utils/transform.util';

export class CreateExpenseDto {
  @Trim() @IsString() @MinLength(2) @MaxLength(60) category!: string;
  @Trim() @IsString() @MinLength(2) @MaxLength(200) title!: string;
  @IsInt() @Min(1) @Max(100_000_000) amount!: number;
  @IsIsoDay() expenseDate!: string;
  @IsOptional() @TrimToNull() @IsString() @MaxLength(500) notes?: string | null;
}

export class UpdateExpenseDto extends PartialType(CreateExpenseDto) {}
