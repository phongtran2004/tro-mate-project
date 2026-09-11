import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'Nguyễn Văn A', description: 'Họ và tên đầy đủ' })
  @IsNotEmpty({ message: 'Họ tên không được để trống' })
  @IsString()
  fullName: string;

  @ApiProperty({
    example: 'user@tromate.vn',
    description: 'Địa chỉ email hợp lệ và duy nhất',
  })
  @IsNotEmpty({ message: 'Email không được để trống' })
  @IsEmail({}, { message: 'Định dạng email không hợp lệ' })
  email: string;

  @ApiProperty({
    example: '0901234567',
    description: 'Số điện thoại nhận mã OTP',
  })
  @IsNotEmpty({ message: 'Số điện thoại không được để trống' })
  @IsString()
  @Matches(/^(0[3|5|7|8|9])[0-9]{8}$/, {
    message:
      'Số điện thoại không đúng định dạng số di động Việt Nam (10 chữ số)',
  })
  phoneNumber: string;

  @ApiProperty({
    example: 'MatKhau@123',
    description: 'Mật khẩu bảo mật (tối thiểu 8 ký tự)',
  })
  @IsNotEmpty({ message: 'Mật khẩu không được để trống' })
  @IsString()
  @MinLength(8, { message: 'Mật khẩu phải có độ dài tối thiểu 8 ký tự' })
  password: string;

  @ApiProperty({
    example: '123456',
    description: 'Mã OTP 6 chữ số đã gửi tới số điện thoại',
  })
  @IsNotEmpty({ message: 'Mã OTP không được để trống' })
  @IsString()
  @Matches(/^[0-9]{6}$/, { message: 'Mã OTP phải bao gồm 6 chữ số' })
  otp: string;

  @ApiProperty({
    required: false,
    description: 'Firebase ID Token nếu xác thực qua Firebase Phone Auth',
  })
  @IsOptional()
  @IsString()
  firebaseIdToken?: string;
}
