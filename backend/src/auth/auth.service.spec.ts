import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthProvider, UserRole, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';
import { IOtpService } from './interfaces/otp-service.interface';

describe('AuthService', () => {
  let authService: AuthService;
  let prisma: any;
  let jwtService: any;
  let configService: any;
  let otpService: IOtpService;
  let firebaseTokenVerifier: any;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: vi.fn(),
        create: vi.fn(),
      },
      phoneNumber: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      authIdentity: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      property: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
      listing: {
        count: vi.fn().mockResolvedValue(0),
      },
      $transaction: vi.fn().mockImplementation((callback) => callback(prisma)),
    };

    jwtService = {
      signAsync: vi
        .fn()
        .mockImplementation((payload) =>
          Promise.resolve(`signed_token_${JSON.stringify(payload)}`),
        ),
      verifyAsync: vi.fn(),
    };

    configService = {
      get: vi.fn().mockImplementation((key: string) => {
        if (key === 'app.jwt.accessSecret') return 'test_access_secret';
        if (key === 'app.jwt.accessExpiresIn') return '15m';
        if (key === 'app.jwt.refreshSecret') return 'test_refresh_secret';
        if (key === 'app.jwt.refreshExpiresIn') return '7d';
        return null;
      }),
    };

    otpService = {
      sendOtp: vi
        .fn()
        .mockResolvedValue({ success: true, message: 'OTP sent' }),
      verifyOtp: vi.fn().mockResolvedValue(true),
    };

    firebaseTokenVerifier = {
      verifyPhoneNumber: vi.fn().mockResolvedValue(null),
    };

    authService = new AuthService(
      prisma,
      jwtService,
      configService,
      otpService,
      firebaseTokenVerifier,
    );
  });

  describe('sendRegisterOtp', () => {
    it('should throw ConflictException if phone number is already registered', async () => {
      prisma.phoneNumber.findUnique.mockResolvedValue({
        id: 'phone-1',
        number: '0901234567',
      });

      await expect(
        authService.sendRegisterOtp({ phoneNumber: '0901234567' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should dispatch OTP if phone number is available', async () => {
      prisma.phoneNumber.findUnique.mockResolvedValue(null);

      const result = await authService.sendRegisterOtp({
        phoneNumber: '0901234567',
      });
      expect(result.success).toBe(true);
      expect(otpService.sendOtp).toHaveBeenCalledWith('0901234567', 'REGISTER');
    });

    it('still succeeds when the internal SMS gateway is down (Firebase delivers the SMS)', async () => {
      prisma.phoneNumber.findUnique.mockResolvedValue(null);
      (otpService.sendOtp as any).mockRejectedValue(new ServiceUnavailableException('SMS down'));

      const result = await authService.sendRegisterOtp({ phoneNumber: '0901234567' });

      expect(result.success).toBe(true);
      expect(result).not.toHaveProperty('debugOtp');
    });

    it('does not swallow the resend cooldown error', async () => {
      prisma.phoneNumber.findUnique.mockResolvedValue(null);
      (otpService.sendOtp as any).mockRejectedValue(new HttpException('wait', HttpStatus.TOO_MANY_REQUESTS));

      await expect(authService.sendRegisterOtp({ phoneNumber: '0901234567' })).rejects.toThrow(HttpException);
    });
  });

  describe('add / change phone when the internal SMS gateway is down', () => {
    beforeEach(() => {
      (otpService.sendOtp as any).mockRejectedValue(new ServiceUnavailableException('SMS down'));
    });

    it('lets the add-phone step succeed so Firebase can deliver the SMS', async () => {
      prisma.phoneNumber.findUnique.mockResolvedValue(null); // chưa có số, số mới chưa ai dùng

      const result = await authService.sendAddPhoneOtp('user-1', { phoneNumber: '0912345678' });

      expect(result.success).toBe(true);
      expect(result).not.toHaveProperty('debugOtp');
      expect(otpService.sendOtp).toHaveBeenCalledWith('0912345678', 'ADD_PHONE');
    });

    it('lets the change-phone step succeed so Firebase can deliver the SMS', async () => {
      prisma.phoneNumber.findUnique
        .mockResolvedValueOnce({ number: '0901234567', userId: 'user-1' }) // số hiện tại
        .mockResolvedValueOnce(null); // số mới chưa ai dùng

      const result = await authService.sendChangePhoneOtp('user-1', { phoneNumber: '0912345678' });

      expect(result.success).toBe(true);
      expect(otpService.sendOtp).toHaveBeenCalledWith('0912345678', 'CHANGE_PHONE');
    });

    it('still refuses a number that belongs to another account', async () => {
      prisma.phoneNumber.findUnique
        .mockResolvedValueOnce({ number: '0901234567', userId: 'user-1' })
        .mockResolvedValueOnce({ number: '0912345678', userId: 'user-2' });

      await expect(
        authService.sendChangePhoneOtp('user-1', { phoneNumber: '0912345678' }),
      ).rejects.toThrow(ConflictException);
      expect(otpService.sendOtp).not.toHaveBeenCalled();
    });
  });

  describe('register', () => {
    const registerDto = {
      fullName: 'Nguyễn Văn A',
      email: 'user@tromate.vn',
      phoneNumber: '0901234567',
      password: 'Password@123',
      otp: '123456',
    };

    it('should throw BadRequestException if OTP verification fails', async () => {
      vi.spyOn(otpService, 'verifyOtp').mockResolvedValue(false);

      await expect(authService.register(registerDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('rejects a forged Firebase token: an unverified token does not replace the OTP', async () => {
      const forgedToken = `x.${Buffer.from(
        JSON.stringify({ phone_number: '+84901234567' }),
      ).toString('base64')}.x`;
      firebaseTokenVerifier.verifyPhoneNumber.mockResolvedValue(null);
      vi.spyOn(otpService, 'verifyOtp').mockResolvedValue(false);

      await expect(
        authService.register({ ...registerDto, firebaseIdToken: forgedToken }),
      ).rejects.toThrow('Mã OTP không chính xác hoặc đã hết hạn');
      expect(firebaseTokenVerifier.verifyPhoneNumber).toHaveBeenCalledWith(forgedToken);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('rejects a genuine Firebase token that was issued for a different phone number', async () => {
      firebaseTokenVerifier.verifyPhoneNumber.mockResolvedValue('0999999999');
      vi.spyOn(otpService, 'verifyOtp').mockResolvedValue(false);

      await expect(
        authService.register({ ...registerDto, firebaseIdToken: 'genuine.token.other' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('accepts a verified Firebase token for the same phone number without an SMS OTP', async () => {
      firebaseTokenVerifier.verifyPhoneNumber.mockResolvedValue('0901234567');
      const verifyOtp = vi.spyOn(otpService, 'verifyOtp').mockResolvedValue(false);
      prisma.user.findUnique.mockResolvedValue({ id: 'existing-user' });

      // passes the OTP gate and reaches the next check (email uniqueness)
      await expect(
        authService.register({ ...registerDto, firebaseIdToken: 'genuine.token.same' }),
      ).rejects.toThrow(ConflictException);
      expect(verifyOtp).not.toHaveBeenCalled();
    });

    it('should throw ConflictException if email is already taken', async () => {
      vi.spyOn(otpService, 'verifyOtp').mockResolvedValue(true);
      prisma.user.findUnique.mockResolvedValue({ id: 'existing-user' });

      await expect(authService.register(registerDto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should throw ConflictException if phone is already taken', async () => {
      vi.spyOn(otpService, 'verifyOtp').mockResolvedValue(true);
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.phoneNumber.findUnique.mockResolvedValue({ id: 'existing-phone' });

      await expect(authService.register(registerDto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should successfully register user, hash password with bcrypt, and return tokens', async () => {
      vi.spyOn(otpService, 'verifyOtp').mockResolvedValue(true);
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.phoneNumber.findUnique.mockResolvedValue(null);

      const createdUser = {
        id: 'user-uuid-1',
        fullName: registerDto.fullName,
        email: registerDto.email,
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        createdAt: new Date(),
        phoneNumber: { number: registerDto.phoneNumber },
      };
      prisma.user.create.mockResolvedValue(createdUser);

      const response = await authService.register(registerDto);

      expect(response.accessToken).toBeDefined();
      expect(response.refreshToken).toBeDefined();
      expect(response.user.id).toBe('user-uuid-1');
      expect(response.user.hasVerifiedPhone).toBe(true);
      expect(response.user.phoneNumber).toBe(registerDto.phoneNumber);
    });
  });

  describe('login', () => {
    it('should throw UnauthorizedException if user is not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        authService.login({
          identifier: 'unknown@tromate.vn',
          password: 'password',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if user account is BANNED', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-banned',
        status: UserStatus.BANNED,
      });

      await expect(
        authService.login({
          identifier: 'banned@tromate.vn',
          password: 'password',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if password does not match bcrypt hash', async () => {
      const passwordHash = await bcrypt.hash('CorrectPassword@123', 10);
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        status: UserStatus.ACTIVE,
        authIdentities: [
          {
            provider: AuthProvider.PHONE,
            passwordHash,
          },
        ],
        phoneNumber: { number: '0901234567' },
      });

      await expect(
        authService.login({
          identifier: 'test@tromate.vn',
          password: 'WrongPassword',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should successfully log in and return tokens with matching password', async () => {
      const password = 'CorrectPassword@123';
      const passwordHash = await bcrypt.hash(password, 10);
      const user = {
        id: 'user-1',
        fullName: 'Test User',
        email: 'test@tromate.vn',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        createdAt: new Date(),
        authIdentities: [
          {
            provider: AuthProvider.PHONE,
            passwordHash,
          },
        ],
        phoneNumber: { number: '0901234567' },
      };
      prisma.user.findUnique.mockResolvedValue(user);

      const response = await authService.login({
        identifier: 'test@tromate.vn',
        password,
      });

      expect(response.accessToken).toBeDefined();
      expect(response.refreshToken).toBeDefined();
      expect(response.user.hasVerifiedPhone).toBe(true);
      expect(response.user.phoneNumber).toBe('0901234567');
    });
  });

  describe('refreshTokens', () => {
    it('should throw UnauthorizedException if refresh token is invalid', async () => {
      jwtService.verifyAsync.mockRejectedValue(new Error('Invalid token'));

      await expect(authService.refreshTokens('invalid-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should return fresh token pair for active user', async () => {
      jwtService.verifyAsync.mockResolvedValue({
        sub: 'user-1',
        role: UserRole.USER,
      });
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        fullName: 'Test User',
        email: 'test@tromate.vn',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        phoneNumber: null, // Google user without phone
      });

      const response = await authService.refreshTokens('valid-refresh-token');

      expect(response.accessToken).toBeDefined();
      expect(response.refreshToken).toBeDefined();
      expect(response.user.hasVerifiedPhone).toBe(false);
      expect(response.user.phoneNumber).toBeNull();
    });
  });

  describe('getMe', () => {
    it('should return fresh profile with dynamic hasVerifiedPhone status', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        fullName: 'Test User',
        email: 'test@tromate.vn',
        avatarUrl: null,
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        createdAt: new Date(),
        phoneNumber: { number: '0901234567' },
      });

      const profile = await authService.getMe('user-1');

      expect(profile.id).toBe('user-1');
      expect(profile.hasVerifiedPhone).toBe(true);
      expect(profile.phoneNumber).toBe('0901234567');
      expect(profile.isLandlord).toBe(false);
      expect(profile.hasActiveListing).toBe(false);
      expect(profile.listingCount).toBe(0);
    });

    it('should classify as isLandlord = true when user owns a property with >= 2 rooms', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'landlord-1',
        fullName: 'Chủ Trọ A',
        email: 'chutro@tromate.vn',
        avatarUrl: null,
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        createdAt: new Date(),
        phoneNumber: { number: '0901234567' },
      });
      prisma.property.findFirst.mockResolvedValue({
        id: 'prop-1',
        _count: { rooms: 5 },
      });
      prisma.listing.count.mockResolvedValue(3);

      const profile = await authService.getMe('landlord-1');

      expect(profile.isLandlord).toBe(true);
      expect(profile.hasActiveListing).toBe(true);
      expect(profile.listingCount).toBe(3);
    });

    it('should classify as isLandlord = false when user has exactly 1 listing (sublease/roommate)', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'tenant-1',
        fullName: 'Sinh Viên B',
        email: 'sinhvien@tromate.vn',
        avatarUrl: null,
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        createdAt: new Date(),
        phoneNumber: { number: '0909876543' },
      });
      prisma.property.findFirst.mockResolvedValue(null);
      prisma.listing.count.mockResolvedValue(1);

      const profile = await authService.getMe('tenant-1');

      expect(profile.isLandlord).toBe(false);
      expect(profile.hasActiveListing).toBe(true);
      expect(profile.listingCount).toBe(1);
    });
  });

  describe('forgot password', () => {
    const phoneNumber = '0912345678';
    const account = (overrides: Record<string, unknown> = {}) => ({
      number: phoneNumber,
      user: {
        id: 'user-1',
        status: UserStatus.ACTIVE,
        authIdentities: [
          { id: 'identity-1', provider: AuthProvider.PHONE, passwordHash: 'old-hash' },
        ],
        ...overrides,
      },
    });

    it('refuses to send a code to a phone number without an account', async () => {
      prisma.phoneNumber.findUnique.mockResolvedValue(null);

      await expect(authService.sendForgotPasswordOtp({ phoneNumber })).rejects.toThrow(
        'chưa đăng ký',
      );
      expect(otpService.sendOtp).not.toHaveBeenCalled();
    });

    it('issues a code with its own purpose for a registered phone number', async () => {
      prisma.phoneNumber.findUnique.mockResolvedValue(account());

      const result = await authService.sendForgotPasswordOtp({ phoneNumber });

      expect(result.success).toBe(true);
      expect(otpService.sendOtp).toHaveBeenCalledWith(phoneNumber, 'RESET_PASSWORD');
    });

    it('still succeeds when the internal SMS gateway is down (Firebase delivers the SMS)', async () => {
      prisma.phoneNumber.findUnique.mockResolvedValue(account());
      (otpService.sendOtp as any).mockRejectedValue(new ServiceUnavailableException('SMS down'));

      await expect(authService.sendForgotPasswordOtp({ phoneNumber })).resolves.toMatchObject({
        success: true,
      });
    });

    it('rejects a wrong code and leaves the password untouched', async () => {
      (otpService.verifyOtp as any).mockResolvedValue(false);

      await expect(
        authService.resetPassword({ phoneNumber, otp: '000000', newPassword: 'MatKhauMoi@123' }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.authIdentity.update).not.toHaveBeenCalled();
    });

    it('does not accept a Firebase token issued for another phone number', async () => {
      firebaseTokenVerifier.verifyPhoneNumber.mockResolvedValue('0999999999');
      (otpService.verifyOtp as any).mockResolvedValue(false);

      await expect(
        authService.resetPassword({
          phoneNumber,
          otp: '123456',
          firebaseIdToken: 'token-of-someone-else',
          newPassword: 'MatKhauMoi@123',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.authIdentity.update).not.toHaveBeenCalled();
    });

    it('stores a bcrypt hash of the new password after a valid code', async () => {
      prisma.phoneNumber.findUnique.mockResolvedValue(account());

      const result = await authService.resetPassword({
        phoneNumber,
        otp: '123456',
        newPassword: 'MatKhauMoi@123',
      });

      expect(result.success).toBe(true);
      expect(otpService.verifyOtp).toHaveBeenCalledWith(phoneNumber, '123456', 'RESET_PASSWORD');
      const { where, data } = prisma.authIdentity.update.mock.calls[0][0];
      expect(where).toEqual({ id: 'identity-1' });
      expect(data.passwordHash).not.toBe('MatKhauMoi@123');
      expect(await bcrypt.compare('MatKhauMoi@123', data.passwordHash)).toBe(true);
    });

    it('accepts a valid Firebase token for the same number without consuming an internal code', async () => {
      prisma.phoneNumber.findUnique.mockResolvedValue(account());
      firebaseTokenVerifier.verifyPhoneNumber.mockResolvedValue(phoneNumber);

      await authService.resetPassword({
        phoneNumber,
        otp: '123456',
        firebaseIdToken: 'valid-token',
        newPassword: 'MatKhauMoi@123',
      });

      expect(otpService.verifyOtp).not.toHaveBeenCalled();
      expect(prisma.authIdentity.update).toHaveBeenCalledTimes(1);
    });

    it('creates the password identity for a Google account that never had one', async () => {
      prisma.phoneNumber.findUnique.mockResolvedValue(
        account({ authIdentities: [{ id: 'g-1', provider: AuthProvider.GOOGLE, passwordHash: null }] }),
      );

      await authService.resetPassword({ phoneNumber, otp: '123456', newPassword: 'MatKhauMoi@123' });

      expect(prisma.authIdentity.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'user-1',
          provider: AuthProvider.PHONE,
          providerUserId: phoneNumber,
        }),
      });
    });

    it('refuses a banned account even with a valid code', async () => {
      prisma.phoneNumber.findUnique.mockResolvedValue(account({ status: UserStatus.BANNED }));

      await expect(
        authService.resetPassword({ phoneNumber, otp: '123456', newPassword: 'MatKhauMoi@123' }),
      ).rejects.toThrow('tạm khóa');
      expect(prisma.authIdentity.update).not.toHaveBeenCalled();
    });
  });

  describe('googleLogin token verification', () => {
    const OUR_CLIENT = 'tromate-web.apps.googleusercontent.com';
    const OTHER_CLIENT = 'other-app.apps.googleusercontent.com';
    const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
    const bad = { ok: false, status: 400, json: async () => ({}) };

    // Mỗi URL của Google trả về một phản hồi giả; URL không khai báo trả về lỗi 400
    const stubGoogle = (responses: { idToken?: unknown; tokenInfo?: unknown; userInfo?: unknown }) => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (url.includes('tokeninfo?id_token=')) return responses.idToken ? ok(responses.idToken) : bad;
          if (url.includes('tokeninfo?access_token=')) return responses.tokenInfo ? ok(responses.tokenInfo) : bad;
          if (url.includes('userinfo')) return responses.userInfo ? ok(responses.userInfo) : bad;
          return bad;
        }),
      );
    };

    const withClientId = (clientId: string | null) => {
      const base = configService.get.getMockImplementation();
      configService.get.mockImplementation((key: string) =>
        key === 'GOOGLE_CLIENT_ID' ? clientId : base(key),
      );
    };

    const activeUser = {
      id: 'user-g',
      email: 'an@gmail.com',
      fullName: 'An',
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
      phoneNumber: null,
    };

    beforeEach(() => {
      withClientId(OUR_CLIENT);
      prisma.authIdentity.findUnique.mockResolvedValue({ user: activeUser });
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const expectLookedUp = (sub: string) =>
      expect(prisma.authIdentity.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { provider_providerUserId: { provider: AuthProvider.GOOGLE, providerUserId: sub } },
        }),
      );

    it('accepts an access token issued to Tro Mate with a verified email', async () => {
      stubGoogle({
        tokenInfo: { sub: 'g-1', aud: OUR_CLIENT, email: 'an@gmail.com', email_verified: 'true' },
        userInfo: { sub: 'g-1', email: 'an@gmail.com', email_verified: true, name: 'An' },
      });

      await authService.googleLogin({ idToken: 'access-token' });
      expectLookedUp('g-1');
    });

    it('rejects an access token issued to another application', async () => {
      stubGoogle({
        tokenInfo: { sub: 'g-1', aud: OTHER_CLIENT, email: 'an@gmail.com', email_verified: 'true' },
        userInfo: { sub: 'g-1', email: 'an@gmail.com', email_verified: true },
      });

      await expect(authService.googleLogin({ idToken: 'stolen-token' })).rejects.toThrow(UnauthorizedException);
      expect(prisma.authIdentity.findUnique).not.toHaveBeenCalled();
    });

    it('rejects an access token that tokeninfo cannot confirm, even if userinfo answers', async () => {
      stubGoogle({ userInfo: { sub: 'g-1', email: 'an@gmail.com', email_verified: true } });

      await expect(authService.googleLogin({ idToken: 'access-token' })).rejects.toThrow(UnauthorizedException);
      expect(prisma.authIdentity.findUnique).not.toHaveBeenCalled();
    });

    it('rejects a Google account whose email is not verified', async () => {
      stubGoogle({
        tokenInfo: { sub: 'g-1', aud: OUR_CLIENT, email: 'an@gmail.com', email_verified: 'false' },
        userInfo: { sub: 'g-1', email: 'an@gmail.com', email_verified: false },
      });

      await expect(authService.googleLogin({ idToken: 'access-token' })).rejects.toThrow(UnauthorizedException);
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('accepts an ID token for Tro Mate and rejects one minted for another app', async () => {
      stubGoogle({
        idToken: { iss: 'https://accounts.google.com', sub: 'g-2', aud: OUR_CLIENT, email: 'an@gmail.com', email_verified: 'true' },
      });
      await authService.googleLogin({ idToken: 'id-token' });
      expectLookedUp('g-2');

      prisma.authIdentity.findUnique.mockClear();
      stubGoogle({
        idToken: { iss: 'https://accounts.google.com', sub: 'g-2', aud: OTHER_CLIENT, email: 'an@gmail.com', email_verified: 'true' },
      });
      await expect(authService.googleLogin({ idToken: 'id-token' })).rejects.toThrow(UnauthorizedException);
      expect(prisma.authIdentity.findUnique).not.toHaveBeenCalled();
    });

    it('rejects every token when GOOGLE_CLIENT_ID is not configured', async () => {
      withClientId(null);
      stubGoogle({
        tokenInfo: { sub: 'g-1', aud: OUR_CLIENT, email: 'an@gmail.com', email_verified: 'true' },
        userInfo: { sub: 'g-1', email: 'an@gmail.com', email_verified: true },
      });

      await expect(authService.googleLogin({ idToken: 'access-token' })).rejects.toThrow(UnauthorizedException);
    });
  });
});
