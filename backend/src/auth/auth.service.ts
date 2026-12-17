import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  AuthProvider,
  UserRole,
  UserStatus,
  WalletStatus,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePhoneDto } from './dto/change-phone.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { GoogleLoginDto } from './dto/google-login.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterSendOtpDto } from './dto/register-send-otp.dto';
import { RegisterDto } from './dto/register.dto';
import { SendOtpDto } from './dto/send-otp.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { VerifyPhoneDto } from './dto/verify-phone.dto';
import { SetPasswordDto } from './dto/set-password.dto';
import { ForgotPasswordSendOtpDto, ResetPasswordDto } from './dto/reset-password.dto';
import {
  AuthTokensResponse,
  UserResponseDto,
} from './interfaces/auth-response.interface';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { IOtpService, OTP_SERVICE } from './interfaces/otp-service.interface';
import { FirebaseTokenVerifierService } from './services/firebase-token-verifier.service';

/** Mục đích của mã OTP đặt lại mật khẩu: tách khỏi mã đăng ký hay đổi số để không dùng lẫn được. */
export const RESET_PASSWORD_PURPOSE = 'RESET_PASSWORD';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly accessSecret: string;
  private readonly accessExpiresIn: string;
  private readonly refreshSecret: string;
  private readonly refreshExpiresIn: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @Inject(OTP_SERVICE) private readonly otpService: IOtpService,
    private readonly firebaseTokenVerifier: FirebaseTokenVerifierService,
  ) {
    this.accessSecret =
      this.configService.get<string>('app.jwt.accessSecret') ||
      'default_jwt_access_secret_tro_mate_2026';
    this.accessExpiresIn =
      this.configService.get<string>('app.jwt.accessExpiresIn') || '15m';
    this.refreshSecret =
      this.configService.get<string>('app.jwt.refreshSecret') ||
      'default_jwt_refresh_secret_tro_mate_2026';
    this.refreshExpiresIn =
      this.configService.get<string>('app.jwt.refreshExpiresIn') || '7d';
  }

  /**
   * 1. Send OTP for Phone Registration
   */
  async sendRegisterOtp(dto: RegisterSendOtpDto) {
    // 1. Pre-validate email uniqueness if provided
    if (dto.email) {
      const existingEmail = await this.prisma.user.findUnique({
        where: { email: dto.email.toLowerCase().trim() },
      });

      if (existingEmail) {
        throw new ConflictException(
          'Email này đã được đăng ký tài khoản. Vui lòng đăng nhập hoặc sử dụng email khác.',
        );
      }
    }

    // 2. Pre-validate phone uniqueness
    const existingPhone = await this.prisma.phoneNumber.findUnique({
      where: { number: dto.phoneNumber },
    });

    if (existingPhone) {
      throw new ConflictException(
        'Số điện thoại này đã được đăng ký tài khoản. Vui lòng đăng nhập hoặc sử dụng số khác.',
      );
    }

    return this.sendOtpOrDeferToFirebase(dto.phoneNumber, 'REGISTER');
  }

  /**
   * Phát mã qua cổng SMS nội bộ (SpeedSMS/eSMS/Twilio) nếu có. Kênh SMS chính là Firebase Phone Auth
   * do trình duyệt gọi ngay sau bước này, và bước xác nhận sau đó vẫn bắt buộc ID token Firebase hợp
   * lệ cho đúng số đó (hoặc mã do hệ thống thực sự phát). Vì vậy bản triển khai không cấu hình cổng
   * SMS nội bộ không làm hỏng bước gửi mã, và cũng không mở đường vòng nào.
   */
  private async sendOtpOrDeferToFirebase(phoneNumber: string, purpose: string) {
    try {
      return await this.otpService.sendOtp(phoneNumber, purpose);
    } catch (error) {
      if (!(error instanceof ServiceUnavailableException)) throw error;
      return {
        success: true,
        message: `Mã OTP sẽ được gửi đến số điện thoại ${phoneNumber} qua tin nhắn SMS.`,
      };
    }
  }

  /**
   * Số điện thoại chỉ được coi là đã xác minh qua Firebase khi ID token có chữ ký hợp lệ của
   * Google, còn hạn, thuộc đúng dự án Firebase của hệ thống và chứa đúng số điện thoại đó.
   */
  private async isPhoneVerifiedByFirebase(
    firebaseIdToken: string,
    phoneNumber: string,
  ): Promise<boolean> {
    const verifiedPhone =
      await this.firebaseTokenVerifier.verifyPhoneNumber(firebaseIdToken);
    if (!verifiedPhone) {
      this.logger.warn(`Firebase ID token rejected for ${phoneNumber}`);
      return false;
    }
    return verifiedPhone === phoneNumber.replace(/^\+84/, '0');
  }

  /**
   * 2. Complete Phone Registration with Verified OTP
   */
  async register(dto: RegisterDto): Promise<AuthTokensResponse> {
    // 1. Verify OTP (via Firebase Phone Auth Token or SMS OTP service)
    let isOtpValid = false;

    if (dto.firebaseIdToken) {
      isOtpValid = await this.isPhoneVerifiedByFirebase(
        dto.firebaseIdToken,
        dto.phoneNumber,
      );
    }

    if (!isOtpValid) {
      isOtpValid = await this.otpService.verifyOtp(
        dto.phoneNumber,
        dto.otp,
        'REGISTER',
      );
    }

    if (!isOtpValid) {
      throw new BadRequestException('Mã OTP không chính xác hoặc đã hết hạn');
    }

    // 2. Check email uniqueness
    const existingEmail = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase().trim() },
    });
    if (existingEmail) {
      throw new ConflictException('Email này đã được đăng ký tài khoản');
    }

    // 3. Check phone uniqueness
    const existingPhone = await this.prisma.phoneNumber.findUnique({
      where: { number: dto.phoneNumber },
    });
    if (existingPhone) {
      throw new ConflictException(
        'Số điện thoại này đã được đăng ký tài khoản',
      );
    }

    // 4. Secure password hash with bcrypt
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(dto.password, saltRounds);

    // 5. Atomic transaction creating User, PhoneNumber, AuthIdentity, and Wallet
    const user = await this.prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          fullName: dto.fullName.trim(),
          email: dto.email.toLowerCase().trim(),
          role: UserRole.USER,
          status: UserStatus.ACTIVE,
          phoneNumber: {
            create: {
              number: dto.phoneNumber,
            },
          },
          authIdentities: {
            create: {
              provider: AuthProvider.PHONE,
              providerUserId: dto.phoneNumber,
              passwordHash,
            },
          },
          wallet: {
            create: {
              balance: 0,
              status: WalletStatus.ACTIVE,
            },
          },
        },
        include: {
          phoneNumber: true,
        },
      });

      return newUser;
    });

    this.logger.log(
      `🎉 User successfully registered: ${user.email} (${dto.phoneNumber})`,
    );

    // 6. Generate minimal immutable tokens
    return this.generateAuthResponse(user, user.phoneNumber?.number || null);
  }

  /**
   * 3. Login with Email or Phone Number + Password
   */
  async login(dto: LoginDto): Promise<AuthTokensResponse> {
    const rawIdentifier = dto.identifier.trim();
    const isEmail = rawIdentifier.includes('@');

    let user: any = null;

    if (isEmail) {
      user = await this.prisma.user.findUnique({
        where: { email: rawIdentifier.toLowerCase() },
        include: {
          phoneNumber: true,
          authIdentities: true,
        },
      });
    } else {
      const phoneRecord = await this.prisma.phoneNumber.findUnique({
        where: { number: rawIdentifier },
        include: {
          user: {
            include: {
              phoneNumber: true,
              authIdentities: true,
            },
          },
        },
      });
      user = phoneRecord?.user || null;
    }

    if (!user) {
      throw new UnauthorizedException(
        'Email, số điện thoại hoặc mật khẩu không chính xác',
      );
    }

    if (user.status === UserStatus.BANNED) {
      throw new UnauthorizedException(
        'Tài khoản đã bị tạm khóa do vi phạm chính sách',
      );
    }

    if (user.status === UserStatus.INACTIVE) {
      throw new UnauthorizedException('Tài khoản chưa được kích hoạt');
    }

    // Locate PHONE AuthIdentity containing passwordHash
    const phoneIdentity = user.authIdentities.find(
      (identity: any) => identity.provider === AuthProvider.PHONE,
    );

    if (!phoneIdentity || !phoneIdentity.passwordHash) {
      throw new UnauthorizedException(
        'Tài khoản chưa thiết lập mật khẩu đăng nhập bằng số điện thoại/email',
      );
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      phoneIdentity.passwordHash,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException(
        'Email, số điện thoại hoặc mật khẩu không chính xác',
      );
    }

    return this.generateAuthResponse(user, user.phoneNumber?.number || null);
  }

  /**
   * 4. Google Login / Registration architecture endpoint
   */
  /**
   * Chỉ nhận token Google được cấp cho chính ứng dụng Trọ Mate (aud/azp nằm trong GOOGLE_CLIENT_ID)
   * và có email đã được Google xác minh. Thiếu kiểm tra aud thì token mà một ứng dụng khác xin được
   * từ người dùng cũng đăng nhập được Trọ Mate dưới tên họ; thiếu email_verified thì một tài khoản
   * Google có email chưa xác minh có thể bị nối vào tài khoản Trọ Mate trùng email.
   * Chưa cấu hình GOOGLE_CLIENT_ID thì từ chối mọi token (fail closed).
   */
  private async verifyGoogleToken(token: string): Promise<{
    sub: string;
    email: string;
    name?: string;
    picture?: string | null;
  } | null> {
    const allowedClientIds = (this.configService.get<string>('GOOGLE_CLIENT_ID') || '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
    if (allowedClientIds.length === 0) {
      this.logger.error('GOOGLE_CLIENT_ID chưa được cấu hình: từ chối đăng nhập bằng Google.');
      return null;
    }
    const isOurClient = (clientId?: string) => !!clientId && allowedClientIds.includes(clientId);
    const isVerified = (value: unknown) => value === true || value === 'true';

    // 1. ID token (One Tap): tokeninfo kiểm tra chữ ký và hạn dùng; ta kiểm tra người phát hành, aud, email
    const idTokenRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`,
    );
    if (idTokenRes.ok) {
      const info: any = await idTokenRes.json();
      const fromGoogle = ['accounts.google.com', 'https://accounts.google.com'].includes(info?.iss);
      if (info?.sub && info?.email && fromGoogle && isOurClient(info.aud) && isVerified(info.email_verified)) {
        return { sub: info.sub, email: info.email, name: info.name, picture: info.picture ?? null };
      }
      this.logger.warn('Google ID token bị từ chối: sai ứng dụng nhận (aud), người phát hành hoặc email chưa xác minh.');
      return null;
    }

    // 2. Access token (nút Google): bắt buộc tokeninfo xác nhận token cấp cho ứng dụng này
    let tokenInfo: any = null;
    try {
      const tokenInfoRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(token)}`,
      );
      if (tokenInfoRes.ok) tokenInfo = await tokenInfoRes.json();
    } catch {
      // không xác minh được thì từ chối bên dưới
    }
    if (!tokenInfo?.sub || !isOurClient(tokenInfo.aud ?? tokenInfo.azp)) {
      this.logger.warn('Google access token bị từ chối: không được cấp cho ứng dụng Trọ Mate.');
      return null;
    }

    // Hồ sơ đầy đủ (tên, ảnh) từ userinfo, thử lại một lần sau 500ms nếu Google chưa kịp đồng bộ token
    let userInfo: any = null;
    for (let attempt = 1; attempt <= 2 && !userInfo; attempt++) {
      try {
        const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (userInfoRes.ok) userInfo = await userInfoRes.json();
        else if (userInfoRes.status === 401 && attempt === 1) {
          await new Promise((resolve) => setTimeout(resolve, 500));
        }
      } catch {
        // thử lại
      }
    }
    if (userInfo && userInfo.sub !== tokenInfo.sub) userInfo = null;

    const email: string | undefined = userInfo?.email ?? tokenInfo.email;
    if (!email || !isVerified(userInfo?.email_verified ?? tokenInfo.email_verified)) {
      this.logger.warn('Google access token bị từ chối: thiếu email hoặc email chưa được Google xác minh.');
      return null;
    }
    return {
      sub: tokenInfo.sub,
      email,
      name: userInfo?.name ?? email.split('@')[0],
      picture: userInfo?.picture ?? null,
    };
  }

  async googleLogin(dto: GoogleLoginDto): Promise<AuthTokensResponse> {
    let googleSubId = '';
    let email = '';
    let fullName = 'Google User';
    let avatarUrl: string | null = null;

    // Xác minh token Google (ID token của One Tap hoặc access token của nút Google)
    try {
      const googleData = await this.verifyGoogleToken(dto.idToken);

      if (googleData) {
        googleSubId = googleData.sub;
        email = googleData.email.toLowerCase();
        fullName = googleData.name || fullName;
        avatarUrl = googleData.picture || null;
      } else if (process.env.NODE_ENV === 'test') {
        // Allow mock payload strictly during vitest unit tests
        const payloadBase64 = dto.idToken.split('.')[1];
        if (payloadBase64) {
          try {
            const parsed = JSON.parse(
              Buffer.from(payloadBase64, 'base64').toString('utf-8'),
            );
            if (parsed?.sub && parsed?.email) {
              googleSubId = parsed.sub;
              email = parsed.email.toLowerCase();
              fullName = parsed.name || fullName;
              avatarUrl = parsed.picture || null;
            }
          } catch {
            // ignore
          }
        }
      } else {
        throw new UnauthorizedException(
          'Mã xác thực Google không hợp lệ hoặc phiên đăng nhập đã hết hạn.',
        );
      }
    } catch (err: any) {
      if (err instanceof UnauthorizedException) {
        throw err;
      }
      throw new UnauthorizedException(
        'Không thể kết nối với dịch vụ Google. Vui lòng thử lại sau ít phút.',
      );
    }
    if (!googleSubId || !email) {
      throw new UnauthorizedException(
        'Mã xác thực Google không hợp lệ hoặc phiên đăng nhập đã hết hạn.',
      );
    }

    // 1. Check if AuthIdentity exists for GOOGLE provider
    let authIdentity = await this.prisma.authIdentity.findUnique({
      where: {
        provider_providerUserId: {
          provider: AuthProvider.GOOGLE,
          providerUserId: googleSubId,
        },
      },
      include: {
        user: {
          include: {
            phoneNumber: true,
          },
        },
      },
    });

    let user: any;

    if (authIdentity) {
      user = authIdentity.user;
    } else {
      // Check if user with this email already exists
      const existingUser = await this.prisma.user.findUnique({
        where: { email },
        include: { phoneNumber: true },
      });

      if (existingUser) {
        // Link Google AuthIdentity to existing User
        await this.prisma.authIdentity.create({
          data: {
            userId: existingUser.id,
            provider: AuthProvider.GOOGLE,
            providerUserId: googleSubId,
            passwordHash: null,
          },
        });
        user = existingUser;
      } else {
        // Create new User + Google AuthIdentity + Wallet (NO PhoneNumber created)
        user = await this.prisma.$transaction(async (tx) => {
          return tx.user.create({
            data: {
              fullName,
              email,
              avatarUrl,
              role: UserRole.USER,
              status: UserStatus.ACTIVE,
              authIdentities: {
                create: {
                  provider: AuthProvider.GOOGLE,
                  providerUserId: googleSubId,
                  passwordHash: null,
                },
              },
              wallet: {
                create: {
                  balance: 0,
                  status: WalletStatus.ACTIVE,
                },
              },
            },
            include: {
              phoneNumber: true,
            },
          });
        });
      }
    }

    if (user.status === UserStatus.BANNED) {
      throw new UnauthorizedException(
        'Tài khoản đã bị tạm khóa do vi phạm chính sách',
      );
    }

    return this.generateAuthResponse(user, user.phoneNumber?.number || null);
  }

  /**
   * 5. Send OTP to add Phone Number (e.g. for Google authenticated users)
   */
  async sendAddPhoneOtp(userId: string, dto: SendOtpDto) {
    const existingUserPhone = await this.prisma.phoneNumber.findUnique({
      where: { userId },
    });

    if (existingUserPhone) {
      throw new BadRequestException(
        'Tài khoản đã có số điện thoại xác thực. Vui lòng dùng chức năng đổi số điện thoại.',
      );
    }

    const isNumberTaken = await this.prisma.phoneNumber.findUnique({
      where: { number: dto.phoneNumber },
    });

    if (isNumberTaken) {
      throw new ConflictException(
        'Số điện thoại này đã được sử dụng bởi tài khoản khác',
      );
    }

    return this.sendOtpOrDeferToFirebase(dto.phoneNumber, 'ADD_PHONE');
  }

  /**
   * 6. Verify and Add Phone Number to account
   */
  async verifyAndAddPhone(userId: string, dto: VerifyPhoneDto) {
    // 1. Try Firebase ID Token verification first (if provided)
    let isValid = false;

    if (dto.firebaseIdToken) {
      isValid = await this.isPhoneVerifiedByFirebase(
        dto.firebaseIdToken,
        dto.phoneNumber,
      );
    }

    // 2. Fallback: verify via in-memory OTP service
    if (!isValid) {
      isValid = await this.otpService.verifyOtp(
        dto.phoneNumber,
        dto.otp,
        'ADD_PHONE',
      );
    }

    if (!isValid) {
      throw new BadRequestException('Mã OTP không chính xác hoặc đã hết hạn');
    }

    const existingUserPhone = await this.prisma.phoneNumber.findUnique({
      where: { userId },
    });

    if (existingUserPhone) {
      throw new BadRequestException('Tài khoản đã có số điện thoại xác thực');
    }

    const isNumberTaken = await this.prisma.phoneNumber.findUnique({
      where: { number: dto.phoneNumber },
    });

    if (isNumberTaken) {
      throw new ConflictException(
        'Số điện thoại này đã được sử dụng bởi tài khoản khác',
      );
    }

    const created = await this.prisma.phoneNumber.create({
      data: {
        userId,
        number: dto.phoneNumber,
      },
    });

    return {
      success: true,
      message: 'Xác thực và liên kết số điện thoại thành công',
      phoneNumber: created.number,
      hasVerifiedPhone: true,
      phoneVerified: true,
    };
  }

  /**
   * 7. Send OTP to Change Phone Number
   */
  async sendChangePhoneOtp(userId: string, dto: SendOtpDto) {
    const currentPhone = await this.prisma.phoneNumber.findUnique({
      where: { userId },
    });

    if (!currentPhone) {
      throw new BadRequestException(
        'Tài khoản chưa có số điện thoại để thay đổi. Vui lòng dùng chức năng liên kết số điện thoại.',
      );
    }

    if (currentPhone.number === dto.phoneNumber) {
      throw new BadRequestException(
        'Số điện thoại mới phải khác với số điện thoại hiện tại',
      );
    }

    const isNumberTaken = await this.prisma.phoneNumber.findUnique({
      where: { number: dto.phoneNumber },
    });

    if (isNumberTaken) {
      throw new ConflictException(
        'Số điện thoại này đã được sử dụng bởi tài khoản khác',
      );
    }

    return this.sendOtpOrDeferToFirebase(dto.phoneNumber, 'CHANGE_PHONE');
  }

  /**
   * 8. Verify and Change Phone Number (replaces old number; maintains 1:1)
   */
  async changePhone(userId: string, dto: ChangePhoneDto) {
    let isValid = false;

    // 1. Try Firebase ID Token verification first (if provided)
    if (dto.firebaseIdToken) {
      isValid = await this.isPhoneVerifiedByFirebase(
        dto.firebaseIdToken,
        dto.newPhoneNumber,
      );
    }

    // 2. Fallback: verify via in-memory OTP service
    if (!isValid) {
      isValid = await this.otpService.verifyOtp(
        dto.newPhoneNumber,
        dto.otp,
        'CHANGE_PHONE',
      );
    }

    if (!isValid) {
      throw new BadRequestException('Mã OTP không chính xác hoặc đã hết hạn');
    }

    const currentPhone = await this.prisma.phoneNumber.findUnique({
      where: { userId },
    });

    if (!currentPhone) {
      throw new BadRequestException(
        'Tài khoản chưa có số điện thoại để thay đổi',
      );
    }

    const isNumberTaken = await this.prisma.phoneNumber.findUnique({
      where: { number: dto.newPhoneNumber },
    });

    if (isNumberTaken && isNumberTaken.userId !== userId) {
      throw new ConflictException(
        'Số điện thoại mới đã được sử dụng bởi tài khoản khác',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      // Update the single PhoneNumber record
      await tx.phoneNumber.update({
        where: { userId },
        data: { number: dto.newPhoneNumber },
      });

      // If user has a PHONE AuthIdentity, keep providerUserId aligned
      const phoneIdentity = await tx.authIdentity.findFirst({
        where: { userId, provider: AuthProvider.PHONE },
      });

      if (phoneIdentity) {
        await tx.authIdentity.update({
          where: { id: phoneIdentity.id },
          data: { providerUserId: dto.newPhoneNumber },
        });
      }

    });

    return {
      success: true,
      message: 'Cập nhật số điện thoại thành công',
      phoneNumber: dto.newPhoneNumber,
      hasVerifiedPhone: true,
      phoneVerified: true,
    };
  }

  /**
   * 9. Refresh Token Exchange
   */
  async refreshTokens(refreshToken: string): Promise<AuthTokensResponse> {
    let payload: JwtPayload;

    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.refreshSecret,
      });
    } catch {
      throw new UnauthorizedException(
        'Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { phoneNumber: true },
    });

    if (!user) {
      throw new UnauthorizedException('Người dùng không tồn tại');
    }

    if (user.status === UserStatus.BANNED) {
      throw new UnauthorizedException(
        'Tài khoản đã bị tạm khóa do vi phạm chính sách',
      );
    }

    return this.generateAuthResponse(user, user.phoneNumber?.number || null);
  }

  /**
   * 10. Get Current User Profile (Fresh Data from Database)
   */
  async getMe(userId: string): Promise<UserResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        phoneNumber: true,
        wallet: true,
        authIdentities: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Người dùng không tồn tại');
    }

    const roleMeta = await this.calculateUserRoleMetadata(user.id);
    const hasPassword =
      user.authIdentities?.some((ai) => ai.passwordHash !== null) ?? false;

    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      avatarUrl: user.avatarUrl,
      role: user.role,
      status: user.status,
      phoneNumber: user.phoneNumber?.number || null,
      phoneVerified: user.phoneNumber !== null,
      hasVerifiedPhone: user.phoneNumber !== null,
      hasPassword,
      createdAt: user.createdAt,
      isLandlord: roleMeta.isLandlord,
      hasActiveListing: roleMeta.hasActiveListing,
      listingCount: roleMeta.listingCount,
      bankCode: user.bankCode || null,
      bankName: user.bankName || null,
      bankAccountNumber: user.bankAccountNumber || null,
      bankAccountHolder: user.bankAccountHolder || null,
      bankAutoQr: user.bankAutoQr ?? true,
      wallet: user.wallet
        ? {
            id: user.wallet.id,
            balance: Number(user.wallet.balance),
            status: user.wallet.status,
          }
        : null,
    };
  }

  /**
   * Thiết lập mật khẩu lần đầu (dành cho tài khoản Google chưa có password)
   */
  async setPassword(userId: string, dto: SetPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        phoneNumber: true,
        authIdentities: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Người dùng không tồn tại');
    }

    const hasExistingPassword = user.authIdentities.some(
      (ai) => ai.passwordHash !== null,
    );
    if (hasExistingPassword) {
      throw new BadRequestException(
        'Tài khoản đã có mật khẩu. Vui lòng dùng chức năng Đổi mật khẩu.',
      );
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);

    const phoneIdentity = user.authIdentities.find(
      (ai) => ai.provider === AuthProvider.PHONE,
    );

    if (phoneIdentity) {
      await this.prisma.authIdentity.update({
        where: { id: phoneIdentity.id },
        data: { passwordHash },
      });
    } else {
      const providerUserId = user.phoneNumber?.number || user.email;
      await this.prisma.authIdentity.create({
        data: {
          userId,
          provider: AuthProvider.PHONE,
          providerUserId,
          passwordHash,
        },
      });
    }

    return {
      success: true,
      message: 'Thiết lập mật khẩu tài khoản thành công',
    };
  }

  /**
   * 11. Update Profile (Full Name, Avatar, Bank Account)
   */
  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<UserResponseDto> {
    if (dto.bankAccountNumber !== undefined && dto.bankAccountNumber.trim() !== '') {
      const cleanAcc = dto.bankAccountNumber.trim();
      if (!/^\d{6,19}$/.test(cleanAcc)) {
        throw new BadRequestException('Số tài khoản ngân hàng không hợp lệ (phải từ 6 đến 19 chữ số)');
      }
      if (/^(\d)\1+$/.test(cleanAcc)) {
        throw new BadRequestException('Số tài khoản không tồn tại hoặc không hợp lệ (STK ảo gồm các số lặp lại)');
      }
      const sequentialPatterns = ['0123456789', '123456789', '12345678', '123456', '987654321', '87654321'];
      if (sequentialPatterns.some(p => cleanAcc.includes(p))) {
        throw new BadRequestException('Số tài khoản không tồn tại hoặc không hợp lệ (STK ảo dạng dãy số liên tiếp)');
      }
      if (new Set(cleanAcc.split('')).size <= 2 && cleanAcc.length >= 8) {
        throw new BadRequestException('Số tài khoản không tồn tại hoặc không hợp lệ (STK ảo nghi ngờ số rác)');
      }
    }

    if (dto.email !== undefined && dto.email.trim() !== '') {
      const cleanEmail = dto.email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        throw new BadRequestException('Định dạng địa chỉ email không hợp lệ');
      }
      const existingEmail = await this.prisma.user.findFirst({
        where: {
          email: cleanEmail,
          id: { not: userId },
        },
      });
      if (existingEmail) {
        throw new ConflictException('Địa chỉ email này đã được sử dụng bởi một tài khoản khác trong hệ thống');
      }
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.fullName !== undefined && { fullName: dto.fullName.trim() }),
        ...(dto.email !== undefined && { email: dto.email.trim().toLowerCase() }),
        ...(dto.avatarUrl !== undefined && { avatarUrl: dto.avatarUrl.trim() }),
        ...(dto.bankCode !== undefined && { bankCode: dto.bankCode.trim() }),
        ...(dto.bankName !== undefined && { bankName: dto.bankName.trim() }),
        ...(dto.bankAccountNumber !== undefined && { bankAccountNumber: dto.bankAccountNumber.trim() }),
        ...(dto.bankAccountHolder !== undefined && { bankAccountHolder: dto.bankAccountHolder.trim().toUpperCase() }),
        ...(dto.bankAutoQr !== undefined && { bankAutoQr: dto.bankAutoQr }),
      },
      include: {
        phoneNumber: true,
        wallet: true,
      },
    });

    const [roleMeta, identity] = await Promise.all([
      this.calculateUserRoleMetadata(user.id),
      this.prisma.authIdentity.findFirst({
        where: { userId: user.id, passwordHash: { not: null } },
        select: { id: true },
      }),
    ]);

    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      avatarUrl: user.avatarUrl,
      role: user.role,
      status: user.status,
      phoneNumber: user.phoneNumber?.number || null,
      phoneVerified: user.phoneNumber !== null,
      hasVerifiedPhone: user.phoneNumber !== null,
      hasPassword: Boolean(identity),
      createdAt: user.createdAt,
      isLandlord: roleMeta.isLandlord,
      hasActiveListing: roleMeta.hasActiveListing,
      listingCount: roleMeta.listingCount,
      bankCode: user.bankCode || null,
      bankName: user.bankName || null,
      bankAccountNumber: user.bankAccountNumber || null,
      bankAccountHolder: user.bankAccountHolder || null,
      bankAutoQr: user.bankAutoQr ?? true,
      wallet: user.wallet
        ? {
            id: user.wallet.id,
            balance: Number(user.wallet.balance),
            status: user.wallet.status,
          }
        : null,
    };
  }

  /**
   * Quên mật khẩu, bước 1: kiểm tra số điện thoại thuộc một tài khoản đang hoạt động rồi phát mã OTP.
   *
   * Kênh SMS chính của hệ thống là Firebase Phone Auth do trình duyệt gọi trực tiếp, nên việc cổng
   * SMS nội bộ không gửi được không phải là lỗi của bước này.
   */
  async sendForgotPasswordOtp(dto: ForgotPasswordSendOtpDto) {
    await this.findResettableAccount(dto.phoneNumber);

    let debugOtp: string | undefined;
    try {
      const sent = await this.otpService.sendOtp(dto.phoneNumber, RESET_PASSWORD_PURPOSE);
      debugOtp = sent.debugOtp;
    } catch (error) {
      if (!(error instanceof ServiceUnavailableException)) throw error;
    }

    return {
      success: true,
      message: 'Mã xác thực đã được gửi đến số điện thoại của bạn.',
      ...(debugOtp && { debugOtp }),
    };
  }

  /**
   * Quên mật khẩu, bước 2: đặt mật khẩu mới sau khi chứng minh được quyền sở hữu số điện thoại
   * (Firebase ID token hợp lệ cho đúng số đó, hoặc mã OTP do hệ thống phát).
   */
  async resetPassword(dto: ResetPasswordDto) {
    let isVerified = false;
    if (dto.firebaseIdToken) {
      isVerified = await this.isPhoneVerifiedByFirebase(dto.firebaseIdToken, dto.phoneNumber);
    }
    if (!isVerified) {
      isVerified = await this.otpService.verifyOtp(dto.phoneNumber, dto.otp, RESET_PASSWORD_PURPOSE);
    }
    if (!isVerified) {
      throw new BadRequestException('Mã OTP không chính xác hoặc đã hết hạn');
    }

    const user = await this.findResettableAccount(dto.phoneNumber);
    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    const phoneIdentity = user.authIdentities.find(
      (identity) => identity.provider === AuthProvider.PHONE,
    );

    if (phoneIdentity) {
      await this.prisma.authIdentity.update({
        where: { id: phoneIdentity.id },
        data: { passwordHash },
      });
    } else {
      // Tài khoản Google đã xác minh số điện thoại nhưng chưa từng đặt mật khẩu
      await this.prisma.authIdentity.create({
        data: {
          userId: user.id,
          provider: AuthProvider.PHONE,
          providerUserId: dto.phoneNumber,
          passwordHash,
        },
      });
    }

    this.logger.log(`Password reset completed for user ${user.id}`);
    return {
      success: true,
      message: 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.',
    };
  }

  private async findResettableAccount(phoneNumber: string) {
    const phoneRecord = await this.prisma.phoneNumber.findUnique({
      where: { number: phoneNumber },
      include: { user: { include: { authIdentities: true } } },
    });
    const user = phoneRecord?.user;
    if (!user) {
      throw new NotFoundException('Số điện thoại này chưa đăng ký tài khoản Trọ Mate.');
    }
    if (user.status === UserStatus.BANNED) {
      throw new ForbiddenException('Tài khoản đã bị tạm khóa do vi phạm chính sách');
    }
    return user;
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('Mật khẩu mới phải khác mật khẩu hiện tại');
    }

    const identity = await this.prisma.authIdentity.findFirst({
      where: { userId, provider: AuthProvider.PHONE },
      select: { id: true, passwordHash: true },
    });
    if (!identity?.passwordHash) {
      throw new BadRequestException('Tài khoản chưa thiết lập mật khẩu đăng nhập');
    }
    if (!(await bcrypt.compare(dto.currentPassword, identity.passwordHash))) {
      throw new BadRequestException('Mật khẩu hiện tại không chính xác');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.authIdentity.update({
      where: { id: identity.id },
      data: { passwordHash },
    });
    return { success: true, message: 'Đổi mật khẩu thành công' };
  }

  /**
   * Internal Helper: Deterministic Landlord & Listing Metadata Calculation
   * Only classifies as Landlord if user owns a multi-room property (>= 2 rooms)
   * or has >= 2 active listings.
   */
  private async calculateUserRoleMetadata(userId: string): Promise<{
    isLandlord: boolean;
    hasActiveListing: boolean;
    listingCount: number;
  }> {
    const [multiRoomProperty, activeListingCount] = await Promise.all([
      this.prisma.property.findFirst({
        where: { ownerId: userId },
        include: { _count: { select: { rooms: true } } },
      }),
      this.prisma.listing.count({
        where: {
          posterId: userId,
          status: { in: ['PUBLISHED', 'PENDING'] },
        },
      }),
    ]);

    const isLandlord = Boolean(
      (multiRoomProperty && multiRoomProperty._count.rooms >= 2) ||
      activeListingCount >= 2,
    );

    return {
      isLandlord,
      hasActiveListing: activeListingCount > 0,
      listingCount: activeListingCount,
    };
  }

  /**
   * Internal Helper: Generate Tokens with Minimal Immutable Claims
   */
  private async generateAuthResponse(
    user: any,
    verifiedPhoneNumber: string | null,
  ): Promise<AuthTokensResponse> {
    // Strictly minimal and immutable JWT payload: sub and role only!
    const payload: JwtPayload = {
      sub: user.id,
      role: user.role,
    };

    const [accessToken, refreshToken, roleMeta, identity] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.accessSecret,
        expiresIn: this.accessExpiresIn as any,
      }),
      this.jwtService.signAsync(
        { sub: user.id },
        {
          secret: this.refreshSecret,
          expiresIn: this.refreshExpiresIn as any,
        },
      ),
      this.calculateUserRoleMetadata(user.id),
      this.prisma.authIdentity.findFirst({
        where: { userId: user.id, passwordHash: { not: null } },
        select: { id: true },
      }),
    ]);

    return {
      accessToken,
      refreshToken,
      expiresIn: 15 * 60, // 15 minutes in seconds
      tokenType: 'Bearer',
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        avatarUrl: user.avatarUrl || null,
        role: user.role,
        status: user.status,
        phoneNumber: verifiedPhoneNumber,
        phoneVerified: verifiedPhoneNumber !== null,
        hasVerifiedPhone: verifiedPhoneNumber !== null,
        hasPassword: Boolean(identity),
        isLandlord: roleMeta.isLandlord,
        hasActiveListing: roleMeta.hasActiveListing,
        listingCount: roleMeta.listingCount,
        bankCode: user.bankCode || null,
        bankName: user.bankName || null,
        bankAccountNumber: user.bankAccountNumber || null,
        bankAccountHolder: user.bankAccountHolder || null,
        bankAutoQr: user.bankAutoQr ?? true,
        createdAt: user.createdAt,
      },
    };
  }
}
