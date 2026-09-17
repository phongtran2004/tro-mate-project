"use client";

import React from "react";
import { Lock, LogIn, UserPlus } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";

interface AuthRequiredStateProps {
  title?: string;
  description?: string;
  footerText?: string;
  icon?: React.ReactNode;
}

export function AuthRequiredState({
  title = "Yêu cầu đăng nhập tài khoản",
  description = "Tính năng này chỉ dành riêng cho thành viên đã đăng nhập tài khoản Trọ Mate.",
  footerText = "Trọ Mate • Nền tảng tìm kiếm và quản lý phòng trọ minh bạch, tiện lợi",
  icon,
}: AuthRequiredStateProps) {
  const { openAuthModal } = useAuth();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-12 text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-red-50 text-[#e03c31] border border-red-100 flex items-center justify-center mx-auto shadow-inner">
          {icon || <Lock className="w-8 h-8" />}
        </div>

        <div className="space-y-2 max-w-md mx-auto">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
            {description}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Button
            onClick={() => openAuthModal("LOGIN")}
            className="w-full sm:w-auto bg-[#e03c31] hover:bg-[#c82b21] text-white px-6 py-2.5 text-xs font-bold shadow-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" /> Đăng nhập ngay
          </Button>
          <Button
            variant="outline"
            onClick={() => openAuthModal("REGISTER")}
            className="w-full sm:w-auto border-slate-300 text-slate-700 hover:bg-slate-50 px-6 py-2.5 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" /> Đăng ký tài khoản
          </Button>
        </div>

        {footerText && (
          <div className="pt-4 border-t border-slate-100 text-[11px] text-slate-400">
            {footerText}
          </div>
        )}
      </div>
    </div>
  );
}
