import { baseApi } from './baseApi';
import { UserProfile } from '@/types/user';

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: string;
  user: UserProfile;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data: T;
}

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation<
      ApiResponse<AuthTokensResponse>,
      { identifier: string; password: string }
    >({
      query: (body) => ({
        url: '/auth/login',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['User'],
    }),

    sendRegisterOtp: builder.mutation<
      ApiResponse<{ success: boolean; message: string; otp?: string }>,
      { phoneNumber: string; email?: string; password?: string; fullName?: string }
    >({
      query: (body) => ({
        url: '/auth/register/send-otp',
        method: 'POST',
        body,
      }),
    }),

    register: builder.mutation<
      ApiResponse<AuthTokensResponse>,
      {
        fullName: string;
        email: string;
        phoneNumber: string;
        password: string;
        otp: string;
        firebaseIdToken?: string;
      }
    >({
      query: (body) => ({
        url: '/auth/register',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['User'],
    }),

    googleLogin: builder.mutation<
      ApiResponse<AuthTokensResponse>,
      { idToken: string }
    >({
      query: (body) => ({
        url: '/auth/google',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['User'],
    }),

    getMe: builder.query<ApiResponse<UserProfile>, void>({
      query: () => '/auth/me',
      providesTags: ['User'],
    }),

    updateProfile: builder.mutation<
      ApiResponse<UserProfile>,
      {
        fullName?: string;
        email?: string;
        avatarUrl?: string;
        bankCode?: string;
        bankName?: string;
        bankAccountNumber?: string;
        bankAccountHolder?: string;
        bankAutoQr?: boolean;
      }
    >({
      query: (body) => ({
        url: '/auth/profile',
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['User'],
    }),

    changePassword: builder.mutation<
      ApiResponse<{ success: boolean; message: string }>,
      { currentPassword: string; newPassword: string }
    >({
      query: (body) => ({
        url: '/auth/password/change',
        method: 'POST',
        body,
      }),
    }),

    sendForgotPasswordOtp: builder.mutation<
      ApiResponse<{ success: boolean; message: string; debugOtp?: string }>,
      { phoneNumber: string }
    >({
      query: (body) => ({
        url: '/auth/password/forgot/send-otp',
        method: 'POST',
        body,
      }),
    }),

    resetPassword: builder.mutation<
      ApiResponse<{ success: boolean; message: string }>,
      { phoneNumber: string; otp: string; newPassword: string; firebaseIdToken?: string }
    >({
      query: (body) => ({
        url: '/auth/password/reset',
        method: 'POST',
        body,
      }),
    }),

    setPassword: builder.mutation<
      ApiResponse<{ success: boolean; message: string }>,
      { newPassword: string }
    >({
      query: (body) => ({
        url: '/auth/password/set',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['User'],
    }),

    sendAddPhoneOtp: builder.mutation<
      ApiResponse<{ success: boolean; message: string; otp?: string }>,
      { phoneNumber: string }
    >({
      query: (body) => ({
        url: '/auth/phone/send-otp',
        method: 'POST',
        body,
      }),
    }),

    verifyAndAddPhone: builder.mutation<
      ApiResponse<{ success: boolean; message: string }>,
      { phoneNumber: string; otp: string; firebaseIdToken?: string }
    >({
      query: (body) => ({
        url: '/auth/phone/verify',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['User'],
    }),

    sendChangePhoneOtp: builder.mutation<
      ApiResponse<{ success: boolean; message: string; otp?: string }>,
      { phoneNumber: string }
    >({
      query: (body) => ({
        url: '/auth/phone/change/send-otp',
        method: 'POST',
        body,
      }),
    }),

    changePhone: builder.mutation<
      ApiResponse<{ success: boolean; message: string }>,
      { newPhoneNumber: string; otp: string; firebaseIdToken?: string }
    >({
      query: (body) => ({
        url: '/auth/phone/change',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['User'],
    }),

    logoutApi: builder.mutation<ApiResponse<{ message: string }>, void>({
      query: () => ({
        url: '/auth/logout',
        method: 'POST',
      }),
      invalidatesTags: ['User'],
    }),
  }),
});

export const {
  useLoginMutation,
  useSendRegisterOtpMutation,
  useRegisterMutation,
  useGoogleLoginMutation,
  useGetMeQuery,
  useLazyGetMeQuery,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useSetPasswordMutation,
  useSendForgotPasswordOtpMutation,
  useResetPasswordMutation,
  useSendAddPhoneOtpMutation,
  useVerifyAndAddPhoneMutation,
  useSendChangePhoneOtpMutation,
  useChangePhoneMutation,
  useLogoutApiMutation,
} = authApi;
