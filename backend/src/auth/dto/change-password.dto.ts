import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @ApiProperty({ minLength: 8, maxLength: 128, description: 'Mật khẩu hiện tại' })
  @IsNotEmpty({ message: 'Vui lòng nhập mật khẩu hiện tại' })
  @IsString({ message: 'Mật khẩu hiện tại phải là chuỗi ký tự' })
  @MinLength(8, { message: 'Mật khẩu hiện tại phải có tối thiểu 8 ký tự' })
  @MaxLength(128, { message: 'Mật khẩu hiện tại không được vượt quá 128 ký tự' })
  currentPassword: string;

  @ApiProperty({ minLength: 8, maxLength: 128, description: 'Mật khẩu mới' })
  @IsNotEmpty({ message: 'Vui lòng nhập mật khẩu mới' })
  @IsString({ message: 'Mật khẩu mới phải là chuỗi ký tự' })
  @MinLength(8, { message: 'Mật khẩu mới phải có tối thiểu 8 ký tự' })
  @MaxLength(128, { message: 'Mật khẩu mới không được vượt quá 128 ký tự' })
  newPassword: string;
}
