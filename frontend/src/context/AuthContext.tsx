"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { UserProfile } from "@/types/user";
import { UserWallet } from "@/types/package";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { logout as logoutAction, updateUser, setCredentials, hydrateFromStorage } from "@/store/authSlice";
import { useGetMeQuery, useLogoutApiMutation } from "@/store/api/authApi";
import { useGetWalletMeQuery } from "@/store/api/billingApi";
import { baseApi } from "@/store/api/baseApi";

interface AuthContextType {
  user: UserProfile | null;
  wallet: UserWallet;
  isAuthenticated: boolean;
  isAuthHydrated: boolean;
  isPhoneVerified: boolean;
  isAuthModalOpen: boolean;
  authModalTab: "LOGIN" | "REGISTER";
  openAuthModal: (tab?: "LOGIN" | "REGISTER") => void;
  closeAuthModal: () => void;
  login: (user: UserProfile, accessToken: string, refreshToken?: string) => void;
  logout: () => void;
  updateProfile: (updatedData: Partial<UserProfile>) => void;
  depositWallet: (amount: number) => void;
  deductWallet: (amount: number) => boolean;
  refreshWallet: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const auth = useAppSelector((state) => state.auth);
  const [logoutApi] = useLogoutApiMutation();

  // Global Auth Modal controls
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<"LOGIN" | "REGISTER">("LOGIN");

  const openAuthModal = (tab: "LOGIN" | "REGISTER" = "LOGIN") => {
    setAuthModalTab(tab);
    setIsAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setIsAuthModalOpen(false);
  };

  // Hydrate auth state from localStorage on client mount (after SSR hydration)
  useEffect(() => {
    dispatch(hydrateFromStorage());
  }, [dispatch]);

  // Query backend for fresh profile when authenticated
  const { data: meData } = useGetMeQuery(undefined, {
    skip: !auth.accessToken,
    refetchOnMountOrArgChange: true,
  });

  // ═══ Realtime Wallet Sync via RTK Query ═══
  // This query auto-refetches when any mutation invalidates the 'Wallet' tag
  // (e.g., upgradeListingVip, depositWallet, createListing with VIP, etc.)
  const { data: walletData, refetch: refetchWalletMe } = useGetWalletMeQuery(undefined, {
    skip: !auth.accessToken,
  });

  // Keep Redux user profile updated when getMe returns
  useEffect(() => {
    if (meData?.data) {
      dispatch(updateUser(meData.data));
    }
  }, [meData, dispatch]);

  // Derive wallet from RTK Query walletData (realtime) → fallback to auth.user.wallet
  const wallet: UserWallet = useMemo(() => {
    const balance = walletData?.balance ?? (auth.user?.wallet ? Number(auth.user.wallet.balance) : 0);
    return {
      mainBalance: balance || 0,
      promoBalance: 0,
      virtualAccountNumber: `TM${(auth.user?.id || "00000000").slice(0, 8).toUpperCase()}`,
    };
  }, [walletData, auth.user]);

  const [localWallet, setLocalWallet] = useState<UserWallet>(wallet);

  // Sync localWallet whenever wallet (from RTK Query or auth) changes
  useEffect(() => {
    setLocalWallet(wallet);
  }, [wallet]);

  const login = (user: UserProfile, accessToken: string, refreshToken?: string) => {
    dispatch(baseApi.util.resetApiState());
    dispatch(setCredentials({ accessToken, refreshToken, user }));
  };

  const logout = async () => {
    try {
      if (auth.accessToken) {
        await logoutApi().unwrap().catch(() => { });
      }
    } finally {
      // Chỉ clear auto-select preference, KHÔNG revoke token
      // revoke() sẽ buộc Google hiện consent page lần login tiếp → dễ bị Google 500
      if (typeof window !== "undefined") {
        localStorage.removeItem("tromate_bank_config");
        localStorage.removeItem("tromate_invoices");
        const { clearLastGoogleAccessToken } =
          await import("@/components/auth/AuthModal");
        clearLastGoogleAccessToken();
        const google = (window as any).google;
        if (google?.accounts?.id) {
          // Xóa auto-select để user phải chủ động chọn tài khoản lần sau
          google.accounts.id.disableAutoSelect();
        }
      }
      dispatch(logoutAction());
      dispatch(baseApi.util.resetApiState());
    }
  };

  const updateProfileData = (updatedData: Partial<UserProfile>) => {
    dispatch(updateUser(updatedData));
  };

  const depositWallet = (amount: number) => {
    setLocalWallet((prev) => ({
      ...prev,
      mainBalance: prev.mainBalance + amount,
    }));
  };

  const deductWallet = (amount: number): boolean => {
    if (localWallet.mainBalance + localWallet.promoBalance < amount) return false;

    setLocalWallet((prev) => {
      let remaining = amount;
      let newPromo = prev.promoBalance;
      let newMain = prev.mainBalance;

      if (newPromo >= remaining) {
        newPromo -= remaining;
        remaining = 0;
      } else {
        remaining -= newPromo;
        newPromo = 0;
        newMain -= remaining;
      }

      return {
        ...prev,
        promoBalance: newPromo,
        mainBalance: newMain,
      };
    });

    return true;
  };

  const refreshWallet = async () => {
    try {
      // Refetch the canonical /wallet/me RTK Query cache.
      // This propagates to all consumers via walletData → wallet → localWallet chain.
      await refetchWalletMe();
    } catch (err) {
      console.error("Failed to refresh wallet", err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user: auth.user,
        wallet: localWallet,
        isAuthenticated: auth.isAuthenticated,
        isAuthHydrated: auth.isHydrated,
        isPhoneVerified: auth.isPhoneVerified,
        isAuthModalOpen,
        authModalTab,
        openAuthModal,
        closeAuthModal,
        login,
        logout,
        updateProfile: updateProfileData,
        depositWallet,
        deductWallet,
        refreshWallet,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
