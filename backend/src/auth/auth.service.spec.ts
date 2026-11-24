import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthProvider, UserRole, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
});
