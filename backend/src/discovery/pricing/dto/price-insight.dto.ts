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

  /** Diện tích (m²). Có diện tích thì so theo giá/m², thiếu thì so tổng giá thuê. */
  @ApiPropertyOptional({ example: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(1000)
  area?: number;

  @ApiPropertyOptional({ enum: RoomType })
  @IsOptional()
  @IsEnum(RoomType)
  roomType?: RoomType;
}
