import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { PropertyStatus, RentalType, RoomType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class CreatePropertyDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(150) name!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
  @ApiProperty() @IsString() @MaxLength(255) address!: string;
  @ApiProperty() @IsString() @MaxLength(100) ward!: string;
  @ApiProperty() @IsString() @MaxLength(100) district!: string;
  @ApiProperty() @IsString() @MaxLength(100) province!: string;
  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;
  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;
}

export class UpdatePropertyDto extends PartialType(CreatePropertyDto) {
  @ApiPropertyOptional({ enum: PropertyStatus })
  @IsOptional()
  @IsEnum(PropertyStatus)
  status?: PropertyStatus;
}

export class PropertyQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() province?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() district?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
}

export class CreateRoomDto {
  @ApiProperty() @IsString() @MaxLength(50) roomNumber!: string;
  @ApiProperty() @Type(() => Number) @IsInt() @Min(0) floor!: number;
  @ApiProperty() @Type(() => Number) @IsNumber() @Min(1) area!: number;
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1) maxOccupants!: number;
  @ApiProperty({ enum: RoomType }) @IsEnum(RoomType) roomType!: RoomType;
  @ApiProperty({ enum: RentalType })
  @IsEnum(RentalType)
  rentalType!: RentalType;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  amenityIds?: string[];
}

export class UpdateRoomDto extends PartialType(CreateRoomDto) {}
