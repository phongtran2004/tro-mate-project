import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional({
    example: 'Nguyễn Văn A',
    description: 'Họ và tên hiển thị',
  })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Họ và tên phải có tối thiểu 2 ký tự' })
  @MaxLength(100, { message: 'Họ và tên không vượt quá 100 ký tự' })
  fullName?: string;
 
  @ApiPropertyOptional({
    example: 'chutro@tromate.vn',
    description: 'Địa chỉ email định danh tài khoản',
  })
  @IsOptional()
  @IsString()
  email?: string;

  @ApiPropertyOptional({
    example: 'https://example.com/avatar.jpg',
    description: 'Đường dẫn ảnh đại diện',
  })
  @IsOptional()
  @IsUrl({}, { message: 'Đường dẫn ảnh đại diện không hợp lệ' })
  avatarUrl?: string;

  @ApiPropertyOptional({
    example: 'MB',
    description: 'Mã ngân hàng (ví dụ: MB, VCB, TCB)',
  })
  @IsOptional()
  @IsString()
  bankCode?: string;

  @ApiPropertyOptional({
    example: 'MB Bank - Ngân hàng TMCP Quân Đội',
    description: 'Tên đầy đủ ngân hàng',
  })
  @IsOptional()
  @IsString()
  bankName?: string;

  @ApiPropertyOptional({
    example: '0336329220',
    description: 'Số tài khoản ngân hàng thụ hưởng',
  })
  @IsOptional()
  @IsString()
  bankAccountNumber?: string;

  @ApiPropertyOptional({
    example: 'TRAN THI THUE TRO',
    description: 'Tên chủ tài khoản ngân hàng (in hoa)',
  })
  @IsOptional()
  @IsString()
  bankAccountHolder?: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Tự động đính kèm QR VietQR',
  })
  @IsOptional()
  bankAutoQr?: boolean;
}
