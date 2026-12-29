import { ComplaintStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { Trim, TrimToNull } from '../common/utils/transform.util';

export class CreateComplaintDto {
  @Trim() @IsString() @MinLength(2) @MaxLength(40) category!: string;
  @Trim() @IsString() @MinLength(3) @MaxLength(80) title!: string;
  @Trim() @IsString() @MinLength(5) @MaxLength(500) description!: string;
  /** A path returned by `POST /uploads/image`. */
  @IsOptional() @TrimToNull() @Matches(/^\/uploads\/[\w.-]+$/) photoUrl?: string | null;
}

export class UpdateComplaintDto {
  @IsEnum(ComplaintStatus) status!: ComplaintStatus;
  /** Shown to the tenant. */
  @IsOptional() @TrimToNull() @IsString() @MaxLength(500) ownerNotes?: string | null;
}
