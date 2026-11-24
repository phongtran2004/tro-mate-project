import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { ChangePhoneDto } from './dto/change-phone.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { SetPasswordDto } from './dto/set-password.dto';
import { ForgotPasswordSendOtpDto, ResetPasswordDto } from './dto/reset-password.dto';
import { GoogleLoginDto } from './dto/google-login.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterSendOtpDto } from './dto/register-send-otp.dto';
import { RegisterDto } from './dto/register.dto';
import { SendOtpDto } from './dto/send-otp.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { VerifyPhoneDto } from './dto/verify-phone.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RequestUser } from './interfaces/jwt-payload.interface';

@ApiTags('Authentication & Identity')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register/send-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '1. Gửi mã OTP đăng ký tài khoản qua số điện thoại',
    description:
      'Tạo và gửi mã OTP 6 chữ số đến số điện thoại chưa từng đăng ký',
  })
  @ApiResponse({ status: 200, description: 'Gửi OTP thành công' })
  @ApiResponse({ status: 409, description: 'Số điện thoại đã được đăng ký' })
  async sendRegisterOtp(@Body() dto: RegisterSendOtpDto) {
    return this.authService.sendRegisterOtp(dto);
  }

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: '2. Hoàn tất đăng ký tài khoản với mã OTP',
    description:
      'Xác thực OTP, tạo User, PhoneNumber, AuthIdentity(PHONE) và Wallet',
  })
  @ApiResponse({
    status: 201,
    description: 'Đăng ký thành công, trả về Access Token và Refresh Token',
  })
  @ApiResponse({
    status: 400,
    description: 'Mã OTP không hợp lệ hoặc đã hết hạn',
  })
  @ApiResponse({
    status: 409,
    description: 'Email hoặc số điện thoại đã tồn tại',
  })
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '3. Đăng nhập hệ thống (Email hoặc Số điện thoại + Mật khẩu)',
    description:
      'Xác thực tài khoản và cấp cặp token JWT (Access Token 15m, Refresh Token 7d)',
  })
  @ApiResponse({ status: 200, description: 'Đăng nhập thành công' })
  @ApiResponse({
    status: 401,
    description: 'Thông tin tài khoản hoặc mật khẩu không chính xác',
  })
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @Post('google')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '4. Đăng nhập / Đăng ký qua Google OAuth',
    description:
      'Đăng nhập trực tiếp bằng Google ID Token (chưa hoàn tất phone verification)',
  })
  @ApiResponse({ status: 200, description: 'Đăng nhập Google thành công' })
  async googleLogin(@Body() dto: GoogleLoginDto) {
    return this.authService.googleLogin(dto);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('phone/send-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '5. Gửi mã OTP thêm số điện thoại (cho tài khoản Google)',
    description:
      'Gửi OTP đến số điện thoại mới để hoàn tất xác thực SĐT cho tài khoản',
  })
  @ApiResponse({ status: 200, description: 'Gửi OTP thành công' })
  @ApiResponse({
    status: 400,
    description: 'Tài khoản đã có số điện thoại xác thực',
  })
  @ApiResponse({
    status: 409,
    description: 'Số điện thoại đã được tài khoản khác sử dụng',
  })
  async sendAddPhoneOtp(
    @CurrentUser() user: RequestUser,
    @Body() dto: SendOtpDto,
  ) {
    return this.authService.sendAddPhoneOtp(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('phone/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '6. Xác thực OTP và thêm số điện thoại vào tài khoản',
    description:
      'Xác thực OTP thành công sẽ tạo bản ghi PhoneNumber (trở thành phone-verified)',
  })
  @ApiResponse({
    status: 200,
    description: 'Xác thực số điện thoại thành công',
  })
  @ApiResponse({ status: 400, description: 'Mã OTP không chính xác' })
  async verifyAndAddPhone(
    @CurrentUser() user: RequestUser,
    @Body() dto: VerifyPhoneDto,
  ) {
    return this.authService.verifyAndAddPhone(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('phone/change/send-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '7. Gửi mã OTP thay đổi số điện thoại',
    description: 'Gửi mã OTP xác thực tới số điện thoại mới',
  })
  @ApiResponse({ status: 200, description: 'Gửi OTP thành công' })
  @ApiResponse({
    status: 400,
    description: 'Số điện thoại mới trùng với số điện thoại hiện tại',
  })
  @ApiResponse({
    status: 409,
    description: 'Số điện thoại mới đã được sử dụng bởi người khác',
  })
  async sendChangePhoneOtp(
    @CurrentUser() user: RequestUser,
    @Body() dto: SendOtpDto,
  ) {
    return this.authService.sendChangePhoneOtp(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('phone/change')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '8. Xác thực OTP và cập nhật số điện thoại mới',
    description:
      'Thay thế bản ghi PhoneNumber cũ bằng số điện thoại mới (duy trì 1 SĐT/user)',
  })
  @ApiResponse({
    status: 200,
    description: 'Cập nhật số điện thoại thành công',
  })
  @ApiResponse({ status: 400, description: 'Mã OTP không chính xác' })
  async changePhone(
    @CurrentUser() user: RequestUser,
    @Body() dto: ChangePhoneDto,
  ) {
    return this.authService.changePhone(user.id, dto);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '9. Làm mới Access Token (Token Refreshing)',
    description: 'Nhận cặp token mới bằng Refresh Token hợp lệ',
  })
  @ApiResponse({ status: 200, description: 'Cấp token mới thành công' })
  @ApiResponse({
    status: 401,
    description: 'Refresh token không hợp lệ hoặc đã hết hạn',
  })
  async refreshTokens(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshTokens(dto.refreshToken);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '10. Đăng xuất tài khoản',
    description:
      'Phản hồi thành công để client xóa Access Token và Refresh Token',
  })
  @ApiResponse({ status: 200, description: 'Đăng xuất thành công' })
  async logout() {
    return {
      success: true,
      message: 'Đăng xuất tài khoản thành công',
    };
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Get('me')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '11. Lấy thông tin tài khoản hiện tại (Profile)',
    description:
      'Trả về hồ sơ người dùng kèm trạng thái xác thực số điện thoại được truy vấn trực tiếp từ database',
  })
  @ApiResponse({ status: 200, description: 'Thông tin tài khoản' })
  async getMe(@CurrentUser() user: RequestUser) {
    return this.authService.getMe(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Patch('profile')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '12. Cập nhật hồ sơ cá nhân (Họ tên, Ảnh đại diện)',
    description:
      'Cho phép người dùng đã xác thực cập nhật thông tin họ tên và avatar',
  })
  @ApiResponse({ status: 200, description: 'Cập nhật hồ sơ thành công' })
  async updateProfile(
    @CurrentUser() user: RequestUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(user.id, dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('password/forgot/send-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Quên mật khẩu (1): gửi mã OTP về số điện thoại đã đăng ký' })
  @ApiResponse({ status: 404, description: 'Số điện thoại chưa đăng ký tài khoản' })
  async sendForgotPasswordOtp(@Body() dto: ForgotPasswordSendOtpDto) {
    return this.authService.sendForgotPasswordOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('password/reset')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Quên mật khẩu (2): xác thực OTP và đặt mật khẩu mới' })
  @ApiResponse({ status: 400, description: 'Mã OTP không hợp lệ hoặc đã hết hạn' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('password/change')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '13. Đổi mật khẩu tài khoản' })
  async changePassword(
    @CurrentUser() user: RequestUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @Post('password/set')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '14. Thiết lập mật khẩu lần đầu (cho tài khoản Google)',
  })
  async setPassword(
    @CurrentUser() user: RequestUser,
    @Body() dto: SetPasswordDto,
  ) {
    return this.authService.setPassword(user.id, dto);
  }
}
