import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class AnswerListingQuestionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  listingId!: string;

  @ApiProperty({ example: 'POLICY:PET', description: 'Chủ đề của câu hỏi, lấy từ danh sách câu hỏi đang chờ' })
  @IsString()
  @MaxLength(60)
  topic!: string;

  @ApiProperty({ example: 'Phòng cho nuôi mèo, không nhận chó lớn.' })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(500)
  answer!: string;

  @ApiPropertyOptional({ description: 'Dùng câu trả lời này cho mọi phòng trong cùng dãy trọ' })
  @IsOptional()
  // Lấy giá trị gốc: bộ chuyển kiểu tự động sẽ biến chuỗi "false" thành true
  @Transform(({ obj }) => obj.applyToProperty)
  @IsBoolean()
  applyToProperty?: boolean;

  @ApiPropertyOptional({ format: 'uuid', description: 'Bắt buộc khi topic = OTHER' })
  @IsOptional()
  @IsUUID()
  questionId?: string;
}

export class DismissListingQuestionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  listingId!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(60)
  topic!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  questionId?: string;
}
