import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RoomType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class DraftPriceInsightQueryDto {
  @ApiProperty({ example: 3000000 })
  @Type(() => Number)
  @IsNumber()
  @Min(100000)
  @Max(500000000)
  price!: number;

  @ApiProperty({ example: 'TP. Hồ Chí Minh' })
  @IsString()
  @MaxLength(100)
  province!: string;

  @ApiProperty({ example: 'Quận Gò Vấp' })
  @IsString()
  @MaxLength(100)
  district!: string;

  @ApiPropertyOptional({ enum: RoomType })
  @IsOptional()
  @IsEnum(RoomType)
  roomType?: RoomType;
}
