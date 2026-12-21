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

export interface WithdrawalResponse {
  success: boolean;
  transactionId: string;
  referenceCode: string;
  amount: number;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
  newBalance: number;
  completedAt: string;
}

export interface CreateWithdrawalRequest {
  amount: number;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
}

export interface LookupAccountRequest {
  bankCode: string;
  accountNumber: string;
}

export interface LookupAccountResponse {
  accountName: string;
  bankCode: string;
  accountNumber: string;
  isVerified: boolean;
}

export interface WalletResponse {
  id: string;
  balance: number;
  status: string;
  userId: string;
}

export interface SubscriptionItem {
  id: string;
  startAt: string;
  endAt: string;
  status: 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED';
  createdAt: string;
  membershipPackage: {
    id: string;
    name: string;
    description: string;
    price: number;
    durationDays: number;
    priorityLevel: number;
    benefits: Array<{ id: string; type: string; value: number; description: string; allowedTier?: string | null }>;
  };
}

export interface PurchaseMembershipResponse {
  message: string;
  subscription: SubscriptionItem;
  transaction: { id: string; amount: number; referenceCode: string; createdAt: string; orderCode?: string };
  currentBalance: number;
}

export interface UpgradeMembershipResponse {
  message: string;
  previousPackage: string;
  newPackage: string;
  proratedCredit: number;
  amountDue: number;
  subscription: SubscriptionItem;
  transaction: { id: string; amount: number; referenceCode: string; orderCode?: string };
  currentBalance: number;
}

export interface ApiResponse<T = any> {
  success?: boolean;
  statusCode?: number;
  message?: string;
  data?: T;
}

export interface MembershipVoucher {
  id: string;
  amount: number;
  status: 'ACTIVE' | 'USED' | 'EXPIRED';
  expiresAt: string;
  usedAt?: string | null;
  createdAt: string;
  subscriptionId: string;
}

export const billingApi = baseApi.injectEndpoints({
  overrideExisting: true,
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

    createWithdrawal: builder.mutation<
      WithdrawalResponse,
      CreateWithdrawalRequest
    >({
      query: (body) => ({
        url: '/wallet/withdraw',
        method: 'POST',
        body,
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: ['Wallet'],
    }),

    lookupBankAccount: builder.mutation<
      LookupAccountResponse,
      LookupAccountRequest
    >({
      query: (body) => ({
        url: '/bank-account/lookup',
        method: 'POST',
        body,
      }),
      transformResponse: (response: any) => response?.data || response,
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

    /** Chi phí đã trả cho Trọ Mate (gói tin, đẩy tin, hội viên): tháng này và từ trước tới nay. */
    getMySpending: builder.query<SpendingSummary, void>({
      query: () => '/transactions/me/spending',
      transformResponse: (response: any) => response?.data || response,
      providesTags: ['Wallet'],
    }),

    purchaseMembership: builder.mutation<
      PurchaseMembershipResponse,
      { packageId: string }
    >({
      query: (body) => ({
        url: '/subscriptions',
        method: 'POST',
        body,
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: ['Wallet', 'Subscription', 'Voucher'],
    }),

    upgradeMembership: builder.mutation<
      UpgradeMembershipResponse,
      { newPackageId: string }
    >({
      query: (body) => ({
        url: '/subscriptions/upgrade',
        method: 'POST',
        body,
      }),
      transformResponse: (response: any) => response?.data || response,
      invalidatesTags: ['Wallet', 'Subscription', 'Voucher'],
    }),

    getMySubscriptions: builder.query<SubscriptionItem[], void>({
      query: () => '/subscriptions/me',
      transformResponse: (response: any) => {
        const items = response?.data || response || [];
        return items.map((s: any) => ({
          ...s,
          membershipPackage: {
            ...s.membershipPackage,
            price: Number(s.membershipPackage?.price || 0),
          },
        }));
      },
      providesTags: ['Subscription'],
    }),

    getMyVouchers: builder.query<MembershipVoucher[], { status?: string } | void>({
      query: (params) => ({
        url: '/entitlements/vouchers',
        params: params?.status ? { status: params.status } : undefined,
      }),
      transformResponse: (response: any) => response?.data || response || [],
      providesTags: ['Voucher'],
    }),

    getMyEntitlement: builder.query<{
      subscriptionId: string;
      packageName?: string;
      freeActivationsUsed: number;
      freeQuotaLimit: number;
      freeActivationsRemaining: number;
      allowedTier: 'NORMAL' | 'VIP_SILVER' | 'VIP_GOLD' | 'VIP_DIAMOND' | null;
      discountPercent: number;
      voucherBenefitAmount: number;
      subscriptionEndAt: string;
      spotlightBoostsLimit: number;
      spotlightBoostsUsed: number;
      spotlightBoostsRemaining: number;
    } | null, void>({
      query: () => '/entitlements/me',
      transformResponse: (response: any) => response?.data || response || null,
      providesTags: ['Subscription'],
    }),
  }),
});

export const {
  useGetWalletMeQuery,
  useCreateDepositMutation,
  useCreateWithdrawalMutation,
  useLookupBankAccountMutation,
  useGetTransactionStatusQuery,
  useSimulatePaymentSuccessMutation,
  useGetMyTransactionsQuery,
  useGetMySpendingQuery,
  usePurchaseMembershipMutation,
  useUpgradeMembershipMutation,
  useGetMySubscriptionsQuery,
  useGetMyVouchersQuery,
  useGetMyEntitlementQuery,
} = billingApi;

export interface SpendingBreakdown {
  /** Gói tin VIP và lượt đẩy tin. */
  advertising: number;
  /** Gói hội viên. */
  membership: number;
  total: number;
}

export interface SpendingSummary {
  monthStart: string;
  thisMonth: SpendingBreakdown;
  allTime: SpendingBreakdown;
}
