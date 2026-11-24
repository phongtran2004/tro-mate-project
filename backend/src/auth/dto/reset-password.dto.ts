import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

const PHONE_PATTERN = /^(0[3|5|7|8|9])[0-9]{8}$/;
const PHONE_MESSAGE =
  'Số điện thoại không đúng định dạng số di động Việt Nam (10 chữ số)';

export class ForgotPasswordSendOtpDto {
  @ApiProperty({ example: '0901234567' })
  @IsNotEmpty({ message: 'Số điện thoại không được để trống' })
  @IsString()
  @Matches(PHONE_PATTERN, { message: PHONE_MESSAGE })
  phoneNumber: string;
}

export class ResetPasswordDto {
  @ApiProperty({ example: '0901234567' })
  @IsNotEmpty({ message: 'Số điện thoại không được để trống' })
  @IsString()
  @Matches(PHONE_PATTERN, { message: PHONE_MESSAGE })
  phoneNumber: string;

  @ApiProperty({ example: 'MatKhauMoi@123', description: 'Mật khẩu mới (tối thiểu 8 ký tự)' })
  @IsString({ message: 'Mật khẩu phải là chuỗi ký tự' })
  @MinLength(8, { message: 'Mật khẩu mới phải có tối thiểu 8 ký tự' })
  newPassword: string;

  @ApiProperty({ example: '123456', description: 'Mã OTP 6 chữ số' })
  @IsNotEmpty({ message: 'Mã OTP không được để trống' })
  @IsString()
  @Matches(/^[0-9]{6}$/, { message: 'Mã OTP phải bao gồm 6 chữ số' })
  otp: string;

  @ApiPropertyOptional({ description: 'Firebase ID Token nếu xác thực qua Firebase Phone Auth' })
  @IsOptional()
  @IsString()
  firebaseIdToken?: string;
}
