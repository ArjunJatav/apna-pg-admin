import { PartialType } from '@nestjs/swagger';
import { IsBoolean, IsString, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../common/utils/transform.util';

export class CreateNoticeDto {
  @Trim() @IsString() @MinLength(2) @MaxLength(120) title!: string;
  @Trim() @IsString() @MinLength(2) @MaxLength(2000) body!: string;
  @IsBoolean() isPublished!: boolean;
}

export class UpdateNoticeDto extends PartialType(CreateNoticeDto) {}
