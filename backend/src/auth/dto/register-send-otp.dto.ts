import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class RegisterSendOtpDto {
  @ApiProperty({
    example: '0901234567',
    description:
      'Số điện thoại Việt Nam hợp lệ (10 chữ số, bắt đầu bằng 03, 05, 07, 08, 09)',
  })
  @IsNotEmpty({ message: 'Số điện thoại không được để trống' })
  @IsString()
  @Matches(/^(0[3|5|7|8|9])[0-9]{8}$/, {
    message:
      'Số điện thoại không đúng định dạng số di động Việt Nam (10 chữ số)',
  })
  phoneNumber: string;

  @ApiProperty({
    example: 'user@tromate.vn',
    required: false,
    description:
      'Email của người dùng để kiểm tra tính duy nhất trước khi gửi OTP',
  })
  @IsOptional()
  @IsEmail({}, { message: 'Định dạng email không hợp lệ' })
  email?: string;

  @ApiProperty({
    example: 'MatKhau@123',
    required: false,
    description: 'Mật khẩu để kiểm tra độ dài tối thiểu trước khi gửi OTP',
  })
  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'Mật khẩu phải có độ dài tối thiểu 8 ký tự' })
  password?: string;

  @ApiProperty({
    example: 'Nguyễn Văn A',
    required: false,
    description: 'Họ và tên của người dùng',
  })
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Họ và tên phải có tối thiểu 2 ký tự' })
  fullName?: string;
}
