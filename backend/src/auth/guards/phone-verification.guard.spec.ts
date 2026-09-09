import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { REQUIRE_PHONE_VERIFICATION_KEY } from '../decorators/require-phone-verification.decorator';
import { PhoneVerificationGuard } from './phone-verification.guard';

describe('PhoneVerificationGuard', () => {
  let guard: PhoneVerificationGuard;
  let reflector: any;
  let prisma: any;

  beforeEach(() => {
    reflector = {
      getAllAndOverride: vi.fn(),
    };
    prisma = {
      phoneNumber: {
        findUnique: vi.fn(),
      },
    };
    guard = new PhoneVerificationGuard(reflector, prisma);
  });

  function createMockContext(user: any = null, reqOverrides: any = {}) {
    const request = { user, ...reqOverrides };
    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as any;
  }

  it('should pass through if @RequirePhoneVerification() is not set', async () => {
    reflector.getAllAndOverride.mockReturnValue(false);
    const context = createMockContext();

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(prisma.phoneNumber.findUnique).not.toHaveBeenCalled();
  });

  it('should throw UnauthorizedException if user is not in request context', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    const context = createMockContext(null);

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('should throw ForbiddenException (PHONE_VERIFICATION_REQUIRED) if user has no PhoneNumber record', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    const context = createMockContext({ id: 'user-google' });
    prisma.phoneNumber.findUnique.mockResolvedValue(null);

    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);

    try {
      await guard.canActivate(context);
    } catch (err: any) {
      expect(err.getResponse()?.code).toBe('PHONE_VERIFICATION_REQUIRED');
    }
  });

  it('should return true and attach userPhone when user has an existing PhoneNumber record', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    const requestObj = { user: { id: 'user-1' } };
    const context = {
      switchToHttp: () => ({
        getRequest: () => requestObj,
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as any;

    prisma.phoneNumber.findUnique.mockResolvedValue({ number: '0901234567' });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect((requestObj as any).userPhone).toBe('0901234567');
  });
});
