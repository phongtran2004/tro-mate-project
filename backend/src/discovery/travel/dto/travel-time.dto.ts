import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDefined,
  IsNotEmpty,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

/** Số điểm đến tối đa trong một yêu cầu (đủ cho một trang danh sách và các địa điểm nổi bật). */
export const MAX_TRAVEL_DESTINATIONS = 200;

export class TravelPointDto {
  @ApiProperty({ example: 10.8221, minimum: -90, maximum: 90 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-90)
  @Max(90)
  lat!: number;

  @ApiProperty({ example: 106.6869, minimum: -180, maximum: 180 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-180)
  @Max(180)
  lng!: number;
}

export class TravelDestinationDto extends TravelPointDto {
  /** Mã do bên gọi đặt (mã tin đăng, mã địa điểm…), được trả lại nguyên vẹn để ghép kết quả. */
  @ApiProperty({ example: 'b3f1c2d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d', maxLength: 64 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  id!: string;
}

export class TravelTimesRequestDto {
  @ApiProperty({ type: TravelPointDto, description: 'Điểm xuất phát (vị trí người dùng hoặc một địa điểm)' })
  @IsDefined()
  @ValidateNested()
  @Type(() => TravelPointDto)
  origin!: TravelPointDto;

  @ApiProperty({ type: [TravelDestinationDto], maxItems: MAX_TRAVEL_DESTINATIONS })
  @IsArray()
  @ArrayMaxSize(MAX_TRAVEL_DESTINATIONS)
  @ValidateNested({ each: true })
  @Type(() => TravelDestinationDto)
  destinations!: TravelDestinationDto[];
}
