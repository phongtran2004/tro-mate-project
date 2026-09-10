import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { UserProfile } from '@/types/user';

interface AuthState {
  user: UserProfile | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isPhoneVerified: boolean;
}

const getInitialTokens = () => {
  if (typeof window === 'undefined') {
    return { accessToken: null, refreshToken: null, user: null };
  }
  try {
    const accessToken = localStorage.getItem('tromate_access_token');
    const refreshToken = localStorage.getItem('tromate_refresh_token');
    const savedUser = localStorage.getItem('tromate_user');
    const user = savedUser ? JSON.parse(savedUser) : null;
    return { accessToken, refreshToken, user };
  } catch {
    return { accessToken: null, refreshToken: null, user: null };
  }
};

const initialData = getInitialTokens();

const initialState: AuthState = {
  user: initialData.user,
  accessToken: initialData.accessToken,
  refreshToken: initialData.refreshToken,
  isAuthenticated: !!initialData.accessToken,
  isPhoneVerified: !!initialData.user?.phoneVerified || !!initialData.user?.isPhoneVerified || !!initialData.user?.hasVerifiedPhone,
};

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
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
      state.user = user;
      state.isAuthenticated = true;
      state.isPhoneVerified =
        !!user.phoneVerified || !!user.isPhoneVerified || !!user.hasVerifiedPhone;

      if (typeof window !== 'undefined') {
        localStorage.setItem('tromate_access_token', accessToken);
        if (refreshToken) {
          localStorage.setItem('tromate_refresh_token', refreshToken);
        }
        localStorage.setItem('tromate_user', JSON.stringify(user));
      }
    },
    updateUser: (state, action: PayloadAction<Partial<UserProfile>>) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
        state.isPhoneVerified =
          !!state.user.phoneVerified ||
          !!state.user.isPhoneVerified ||
          !!state.user.hasVerifiedPhone;
        if (typeof window !== 'undefined') {
          localStorage.setItem('tromate_user', JSON.stringify(state.user));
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
      }
    },
  },
});

export const { setCredentials, updateUser, logout } = authSlice.actions;

export default authSlice.reducer;
