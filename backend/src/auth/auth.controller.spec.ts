import { UserRole, UserStatus } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthController } from './auth.controller';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: any;

  beforeEach(() => {
    authService = {
      sendRegisterOtp: vi
        .fn()
        .mockResolvedValue({ success: true, message: 'OTP sent' }),
      register: vi.fn().mockResolvedValue({
        accessToken: 'mock_access_token',
        refreshToken: 'mock_refresh_token',
        expiresIn: 900,
        tokenType: 'Bearer',
        user: {
          id: 'user-1',
          fullName: 'Test User',
          email: 'test@tromate.vn',
          role: UserRole.USER,
          status: UserStatus.ACTIVE,
          phoneNumber: '0901234567',
          hasVerifiedPhone: true,
        },
      }),
      login: vi.fn().mockResolvedValue({
        accessToken: 'mock_access_token',
        refreshToken: 'mock_refresh_token',
        expiresIn: 900,
        tokenType: 'Bearer',
        user: {
          id: 'user-1',
          fullName: 'Test User',
          email: 'test@tromate.vn',
          role: UserRole.USER,
          status: UserStatus.ACTIVE,
          phoneNumber: '0901234567',
          hasVerifiedPhone: true,
        },
      }),
      googleLogin: vi.fn().mockResolvedValue({
        accessToken: 'mock_access_token',
        refreshToken: 'mock_refresh_token',
        expiresIn: 900,
        tokenType: 'Bearer',
        user: {
          id: 'user-google',
          fullName: 'Google User',
          email: 'google@example.com',
          role: UserRole.USER,
          status: UserStatus.ACTIVE,
          phoneNumber: null,
          hasVerifiedPhone: false,
        },
      }),
      sendAddPhoneOtp: vi.fn().mockResolvedValue({ success: true }),
      verifyAndAddPhone: vi
        .fn()
        .mockResolvedValue({
          success: true,
          phoneNumber: '0901234567',
          hasVerifiedPhone: true,
        }),
      sendChangePhoneOtp: vi.fn().mockResolvedValue({ success: true }),
      changePhone: vi
        .fn()
        .mockResolvedValue({
          success: true,
          phoneNumber: '0987654321',
          hasVerifiedPhone: true,
        }),
      refreshTokens: vi
        .fn()
        .mockResolvedValue({
          accessToken: 'new_token',
          refreshToken: 'new_refresh',
        }),
      logout: vi.fn().mockResolvedValue({ success: true }),
      getMe: vi.fn().mockResolvedValue({
        id: 'user-1',
        fullName: 'Test User',
        email: 'test@tromate.vn',
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        phoneNumber: '0901234567',
        hasVerifiedPhone: true,
      }),
    };

    controller = new AuthController(authService);
  });

  it('should call authService.sendRegisterOtp', async () => {
    const dto = { phoneNumber: '0901234567' };
    const res = await controller.sendRegisterOtp(dto);
    expect(authService.sendRegisterOtp).toHaveBeenCalledWith(dto);
    expect(res.success).toBe(true);
  });

  it('should call authService.register and return tokens', async () => {
    const dto = {
      fullName: 'Test User',
      email: 'test@tromate.vn',
      phoneNumber: '0901234567',
      password: 'Password@123',
      otp: '123456',
    };
    const res = await controller.register(dto);
    expect(authService.register).toHaveBeenCalledWith(dto);
    expect(res.accessToken).toBe('mock_access_token');
  });

  it('should call authService.login and return tokens', async () => {
    const dto = { identifier: 'test@tromate.vn', password: 'Password@123' };
    const res = await controller.login(dto);
    expect(authService.login).toHaveBeenCalledWith(dto);
    expect(res.accessToken).toBe('mock_access_token');
  });

  it('should call authService.googleLogin and return tokens with unverified phone', async () => {
    const dto = { idToken: 'google_id_token' };
    const res = await controller.googleLogin(dto);
    expect(authService.googleLogin).toHaveBeenCalledWith(dto);
    expect(res.user.hasVerifiedPhone).toBe(false);
  });

  it('should call authService.getMe with current user ID', async () => {
    const user = { id: 'user-1', role: UserRole.USER };
    const res = await controller.getMe(user);
    expect(authService.getMe).toHaveBeenCalledWith('user-1');
    expect(res.hasVerifiedPhone).toBe(true);
  });
});
