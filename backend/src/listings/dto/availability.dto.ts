import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean } from 'class-validator';

export class AnswerAvailabilityDto {
  @ApiProperty({ description: 'true: phòng còn trống, tin tiếp tục hiển thị; false: đã cho thuê, ẩn tin' })
  // Lấy giá trị gốc từ yêu cầu: bộ chuyển kiểu tự động sẽ biến chuỗi "false" thành true
  @Transform(({ obj }) => obj.available)
  @IsBoolean()
  available!: boolean;
}
