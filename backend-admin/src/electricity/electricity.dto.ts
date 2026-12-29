import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { IsMonth } from '../common/utils/date.util';
import { Trim, TrimToNull } from '../common/utils/transform.util';

export class PreviewSplitDto {
  @IsMonth() billingMonth!: string;
  @IsInt() @Min(1) @Max(10_000_000) totalAmount!: number;
}

class ShareDto {
  @IsUUID() tenantId!: string;
  @IsInt() @Min(0) @Max(10_000_000) shareAmount!: number;
}

export class PostBillDto extends PreviewSplitDto {
  @IsOptional() @Trim() @IsString() @MaxLength(200) meterReadingNote?: string;
  /** A path returned by `POST /uploads/image`. */
  @IsOptional() @TrimToNull() @Matches(/^\/uploads\/[\w.-]+$/) photoUrl?: string | null;
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @ArrayUnique((share: ShareDto) => share.tenantId)
  @ValidateNested({ each: true })
  @Type(() => ShareDto)
  shares!: ShareDto[];
}
