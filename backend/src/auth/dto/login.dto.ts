import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    example: 'nguoithue.tran@tromate.vn',
    description: 'Email hoặc số điện thoại đã đăng ký tài khoản',
  })
  @IsNotEmpty({
    message:
      'Thông tin tài khoản (email hoặc số điện thoại) không được để trống',
  })
  @IsString()
  identifier: string;

  @ApiProperty({ example: 'User@123456', description: 'Mật khẩu tài khoản' })
  @IsNotEmpty({ message: 'Mật khẩu không được để trống' })
  @IsString()
  password: string;
}
