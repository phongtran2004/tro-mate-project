import { describe, it, expect, beforeEach } from 'vitest';
import authReducer, { setCredentials, updateUser, logout } from './authSlice';
import { UserProfile } from '@/types/user';

describe('authSlice Redux Reducer', () => {
  const mockUser: UserProfile = {
    id: 'user-123',
    fullName: 'Nguyễn Văn Test',
    email: 'test@tromate.vn',
    phoneNumber: '0901234567',
    role: 'USER',
    phoneVerified: true,
    isPhoneVerified: true,
    hasVerifiedPhone: true,
    createdAt: new Date().toISOString(),
    wallet: {
      id: 'wallet-123',
      balance: 100000,
      status: 'ACTIVE',
    },
  };

  beforeEach(() => {
    localStorage.clear();
  });

  it('should return initial state correctly', () => {
    const state = authReducer(undefined, { type: 'unknown' });
    expect(state).toBeDefined();
    expect(typeof state.isAuthenticated).toBe('boolean');
  });

  it('should handle setCredentials on login/register', () => {
    const initialState = {
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isPhoneVerified: false,
      isHydrated: true,
    };

    const nextState = authReducer(
      initialState,
      setCredentials({
        accessToken: 'mock_access_token',
        refreshToken: 'mock_refresh_token',
        user: mockUser,
      })
    );

    expect(nextState.isAuthenticated).toBe(true);
    expect(nextState.accessToken).toBe('mock_access_token');
    expect(nextState.refreshToken).toBe('mock_refresh_token');
    expect(nextState.user?.email).toBe('test@tromate.vn');
    expect(nextState.isPhoneVerified).toBe(true);

    // Verify localStorage sync
    expect(localStorage.getItem('tromate_access_token')).toBe('mock_access_token');
  });

  it('should handle updateUser', () => {
    const initialState = {
      user: mockUser,
      accessToken: 'token',
      refreshToken: 'refresh',
      isAuthenticated: true,
      isPhoneVerified: true,
      isHydrated: true,
    };

    const nextState = authReducer(
      initialState,
      updateUser({ fullName: 'Nguyễn Văn Đã Đổi Tên' })
    );

    expect(nextState.user?.fullName).toBe('Nguyễn Văn Đã Đổi Tên');
    expect(nextState.user?.email).toBe('test@tromate.vn');
  });

  it('should handle logout', () => {
    const initialState = {
      user: mockUser,
      accessToken: 'token',
      refreshToken: 'refresh',
      isAuthenticated: true,
      isPhoneVerified: true,
      isHydrated: true,
    };

    const nextState = authReducer(initialState, logout());

    expect(nextState.isAuthenticated).toBe(false);
    expect(nextState.user).toBeNull();
    expect(nextState.accessToken).toBeNull();
    expect(nextState.refreshToken).toBeNull();
    expect(nextState.isPhoneVerified).toBe(false);

    // Verify localStorage cleanup
    expect(localStorage.getItem('tromate_access_token')).toBeNull();
  });

  it('should handle isLandlord and listingCount in setCredentials and updateUser', () => {
    const landlordUser: UserProfile = {
      ...mockUser,
      isLandlord: true,
      hasActiveListing: true,
      listingCount: 3,
    };

    const state = authReducer(
      undefined,
      setCredentials({
        accessToken: 'token-landlord',
        user: landlordUser,
      })
    );

    expect(state.user?.isLandlord).toBe(true);
    expect(state.user?.hasActiveListing).toBe(true);
    expect(state.user?.listingCount).toBe(3);

    // Update listingCount on creating a new listing
    const updatedState = authReducer(
      state,
      updateUser({ listingCount: 4 })
    );

    expect(updatedState.user?.listingCount).toBe(4);
    expect(updatedState.user?.isLandlord).toBe(true);
  });
});
