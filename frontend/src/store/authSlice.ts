import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { UserProfile } from '@/types/user';

interface AuthState {
  user: UserProfile | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isPhoneVerified: boolean;
  isHydrated: boolean;
}

// Always start empty to match SSR output and avoid hydration mismatch
const initialState: AuthState = {
  user: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  isPhoneVerified: false,
  isHydrated: false,
};

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    // Called in useEffect on client to load persisted auth from localStorage
    hydrateFromStorage: (state) => {
      if (typeof window === 'undefined') {
        state.isHydrated = true;
        return;
      }
      try {
        const accessToken = localStorage.getItem('tromate_access_token');
        const refreshToken = localStorage.getItem('tromate_refresh_token');
        const savedUser = localStorage.getItem('tromate_user');
        const user = savedUser ? JSON.parse(savedUser) : null;

        state.accessToken = accessToken;
        state.refreshToken = refreshToken;
        state.user = user;
        state.isAuthenticated = !!accessToken;
        state.isPhoneVerified =
          !!user?.phoneVerified ||
          !!user?.isPhoneVerified ||
          !!user?.hasVerifiedPhone ||
          !!user?.phoneNumber;
        if (user?.role) {
          document.cookie = `tromate_role=${user.role}; path=/; max-age=604800; SameSite=Lax`;
        }
      } catch {
        // localStorage read failed, keep defaults
      }
      state.isHydrated = true;
    },
    setCredentials: (
      state,
      action: PayloadAction<{
        accessToken: string;
        refreshToken?: string;
        user: UserProfile;
      }>
    ) => {
      const { accessToken, refreshToken, user } = action.payload;
      state.accessToken = accessToken;
      if (refreshToken) state.refreshToken = refreshToken;
      state.user = {
        ...user,
        hasPassword:
          user.hasPassword !== undefined
            ? user.hasPassword
            : state.user?.hasPassword,
      };
      state.isAuthenticated = true;
      state.isPhoneVerified =
        !!user.phoneVerified ||
        !!user.isPhoneVerified ||
        !!user.hasVerifiedPhone ||
        !!user.phoneNumber;

      if (typeof window !== 'undefined') {
        localStorage.setItem('tromate_access_token', accessToken);
        if (refreshToken) {
          localStorage.setItem('tromate_refresh_token', refreshToken);
        }
        localStorage.setItem('tromate_user', JSON.stringify(user));
        document.cookie = `tromate_role=${user.role}; path=/; max-age=604800; SameSite=Lax`;
      }
    },
    updateUser: (state, action: PayloadAction<Partial<UserProfile>>) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
        state.isPhoneVerified =
          !!state.user.phoneVerified ||
          !!state.user.isPhoneVerified ||
          !!state.user.hasVerifiedPhone ||
          !!state.user.phoneNumber;
        if (typeof window !== 'undefined') {
          localStorage.setItem('tromate_user', JSON.stringify(state.user));
          if (state.user.role) {
            document.cookie = `tromate_role=${state.user.role}; path=/; max-age=604800; SameSite=Lax`;
          }
        }
      }
    },
    logout: (state) => {
      state.user = null;
      state.accessToken = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
      state.isPhoneVerified = false;

      if (typeof window !== 'undefined') {
        localStorage.removeItem('tromate_access_token');
        localStorage.removeItem('tromate_refresh_token');
        localStorage.removeItem('tromate_user');
        document.cookie = 'tromate_role=; path=/; max-age=0; SameSite=Lax';
      }
    },
  },
});

export const { setCredentials, updateUser, logout, hydrateFromStorage } = authSlice.actions;

export default authSlice.reducer;

