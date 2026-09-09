"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { UserProfile, UserRole } from "@/types/user";
import { UserWallet } from "@/types/package";
import { MOCK_WALLET } from "@/data/mockPackages";

interface AuthContextType {
  user: UserProfile | null;
  wallet: UserWallet;
  isAuthenticated: boolean;
  login: (phoneOrEmail: string) => void;
  logout: () => void;
  updateProfile: (updatedData: Partial<UserProfile>) => void;
  depositWallet: (amount: number) => void;
  deductWallet: (amount: number) => boolean;
}

const DEFAULT_USER: UserProfile = {
  id: "usr-tranphong",
  fullName: "Trần Phong",
  email: "trandiphong004@gmail.com",
  phoneNumber: "0336329220",
  avatarUrl: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80",
  role: "LANDLORD",
  taxCode: "0318291044",
  invoiceName: "Trần Phong",
  invoiceEmail: "trandiphong004@gmail.com",
  companyName: "Hệ thống Nhà Trọ Trọ Mate",
  isPhoneVerified: true,
  isAccountActive: true,
  createdAt: "2022-09-10T00:00:00.000Z",
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(DEFAULT_USER);
  const [wallet, setWallet] = useState<UserWallet>(MOCK_WALLET);

  useEffect(() => {
    const savedUser = localStorage.getItem("tromate_user");
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch {
        // fallback
      }
    }
  }, []);

  const login = (phoneOrEmail: string) => {
    const newUser: UserProfile = {
      ...DEFAULT_USER,
      phoneNumber: phoneOrEmail.includes("@") ? DEFAULT_USER.phoneNumber : phoneOrEmail,
      email: phoneOrEmail.includes("@") ? phoneOrEmail : DEFAULT_USER.email,
    };
    
    setUser(newUser);
    localStorage.setItem("tromate_user", JSON.stringify(newUser));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("tromate_user");
  };

  const updateProfile = (updatedData: Partial<UserProfile>) => {
    if (!user) return;
    const updated = { ...user, ...updatedData };
    setUser(updated);
    localStorage.setItem("tromate_user", JSON.stringify(updated));
  };

  const depositWallet = (amount: number) => {
    setWallet((prev) => ({ ...prev, mainBalance: prev.mainBalance + amount }));
  };

  const deductWallet = (amount: number): boolean => {
    if (wallet.mainBalance + wallet.promoBalance < amount) return false;
    
    setWallet((prev) => {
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

  return (
    <AuthContext.Provider
      value={{
        user,
        wallet,
        isAuthenticated: !!user,
        login,
        logout,
        updateProfile,
        depositWallet,
        deductWallet,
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
