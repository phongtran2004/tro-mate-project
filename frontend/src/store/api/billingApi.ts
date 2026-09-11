import { baseApi } from './baseApi';

export interface DepositResponse {
  transactionId: string;
  orderCode: string;
  referenceCode: string;
  amount: number;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
  accountNumber: string;
  accountName: string;
  bin: string;
  qrCode: string;
  checkoutUrl: string;
  description: string;
  isMock: boolean;
  createdAt: string;
}

export interface TransactionStatusResponse {
  orderCode: string;
  referenceCode: string;
  amount: number;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
  completedAt?: string | null;
  currentBalance: number;
}

export interface WalletResponse {
  id: string;
  balance: number;
  status: string;
  userId: string;
}

export interface ApiResponse<T = any> {
  success?: boolean;
  statusCode?: number;
  message?: string;
  data?: T;
}

export const billingApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getWalletMe: builder.query<WalletResponse, void>({
      query: () => '/wallet/me',
      transformResponse: (response: any) => response?.data || response,
      providesTags: ['Wallet'],
    }),

    createDeposit: builder.mutation<
      DepositResponse,
      { amount: number; description?: string }
    >({
      query: (body) => ({
        url: '/wallet/deposit',
        method: 'POST',
        body,
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: ['Wallet'],
    }),

    getTransactionStatus: builder.query<TransactionStatusResponse, string>({
      query: (orderCode) => `/billing/transactions/${orderCode}/status`,
      transformResponse: (response: any) => response?.data || response,
    }),

    simulatePaymentSuccess: builder.mutation<
      { message: string; orderCode: string; status: string; newBalance: number },
      string
    >({
      query: (orderCode) => ({
        url: `/billing/transactions/${orderCode}/mock-complete`,
        method: 'POST',
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: ['Wallet', 'User'],
    }),

    getMyTransactions: builder.query<
      any,
      { page?: number; limit?: number } | void
    >({
      query: (params) => ({
        url: '/transactions/me',
        params: params || { page: 1, limit: 10 },
      }),
      transformResponse: (response: any) => response?.data || response,
      providesTags: ['Wallet'],
    }),
  }),
});

export const {
  useGetWalletMeQuery,
  useCreateDepositMutation,
  useGetTransactionStatusQuery,
  useSimulatePaymentSuccessMutation,
  useGetMyTransactionsQuery,
} = billingApi;
