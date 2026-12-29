import { OmitType, PartialType } from '@nestjs/swagger';
import { BathroomType } from '@prisma/client';
import {
  ArrayMaxSize,
  IsArray,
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
import { ToBoolean, Trim } from '../common/utils/transform.util';

const MAX_BEDS = 30;
const MAX_RENT = 1_000_000;

export class BuildingDto {
  @Trim() @IsString() @MinLength(1) @MaxLength(60) name!: string;
  @IsOptional() @Trim() @IsString() @MaxLength(500) notes?: string;
}

export class UpdateFloorDto {
  @IsInt() @Min(-5) @Max(100) floorNumber!: number;
  @Trim() @IsString() @MinLength(1) @MaxLength(60) name!: string;
}

export class CreateFloorDto extends UpdateFloorDto {
  @IsUUID() buildingId!: string;
}

export class CreateRoomDto {
  @Trim() @IsString() @MinLength(1) @MaxLength(40) name!: string;
  /** Leave out to use `floorNumber` in the property's main building. */
  @IsOptional() @IsUUID() floorId?: string;
  @IsOptional() @IsInt() @Min(-5) @Max(100) floorNumber?: number;
  @IsInt() @Min(1) @Max(MAX_BEDS) totalBeds!: number;
  @IsInt() @Min(0) @Max(MAX_RENT) monthlyRent!: number;
  @IsOptional() @ToBoolean() @IsBoolean() hasAc?: boolean;
  @IsOptional() @IsEnum(BathroomType) bathroomType?: BathroomType;
  @IsOptional() @IsArray() @ArrayMaxSize(40) @IsString({ each: true }) amenities?: string[];
}

export class UpdateRoomDto extends PartialType(OmitType(CreateRoomDto, ['floorId'])) {}

export class CreateBedDto {
  @IsInt() @Min(1) @Max(999) bedNumber!: number;
  @IsInt() @Min(0) @Max(MAX_RENT) monthlyRent!: number;
}

export class UpdateBedDto {
  @IsOptional() @IsInt() @Min(0) @Max(MAX_RENT) monthlyRent?: number;
  @IsOptional() @ToBoolean() @IsBoolean() underMaintenance?: boolean;
}
