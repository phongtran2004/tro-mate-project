"use client";

import React from "react";
import { CheckCircle2, Crown, Gem, ShieldCheck } from "lucide-react";
import { ListingStatus, VIPTier } from "@/types/listing";
import { cn } from "@/lib/utils";

/* =========================================================================
   1. GENERIC BADGE (Thẻ nhãn cơ bản dạng Pill tối giản, không lạm dụng shadow)
   ========================================================================= */
export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?:
    | "default"
    | "neutral"
    | "outline"
    | "success"
    | "warning"
    | "danger"
    | "info"
    | "glass";
  size?: "xs" | "sm" | "md";
}

export function Badge({
  className,
  variant = "default",
  size = "sm",
  children,
  ...props
}: BadgeProps) {
  const sizeStyles = {
    xs: "text-[10px] px-2 py-0.5 gap-1",
    sm: "text-[11px] px-2.5 py-0.5 gap-1.5",
    md: "text-xs px-3 py-1 gap-1.5",
  };

  const variantStyles = {
    default: "bg-slate-100 text-slate-700 font-medium",
    neutral: "bg-slate-100 text-slate-600 border border-slate-200/80 font-medium",
    outline: "bg-white text-slate-600 border border-slate-200 font-medium",
    success: "bg-emerald-50 text-emerald-700 border border-emerald-200/70 font-medium",
    warning: "bg-amber-50 text-amber-700 border border-amber-200/70 font-medium",
    danger: "bg-rose-50 text-rose-700 border border-rose-200/70 font-medium",
    info: "bg-sky-50 text-sky-700 border border-sky-200/70 font-medium",
    glass: "bg-black/60 backdrop-blur-md text-white border border-white/10 font-medium",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full leading-none select-none transition-colors whitespace-nowrap",
        sizeStyles[size],
        variantStyles[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

/* =========================================================================
   2. VERIFIED BADGE (Badge Xác thực chuẩn hóa cho 2 ngữ cảnh: Overlay & Light)
   ========================================================================= */
export interface VerifiedBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Khi nằm đè lên hình ảnh phòng trọ */
  overlay?: boolean;
  /** Tùy chọn nhãn văn bản, mặc định "Xác thực" */
  label?: string;
  size?: "xs" | "sm";
}

export function VerifiedBadge({
  overlay = false,
  label = "Xác thực",
  size = "xs",
  className,
  ...props
}: VerifiedBadgeProps) {
  if (overlay) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full select-none",
          "bg-black/60 backdrop-blur-md text-white border border-white/10",
          size === "xs" ? "text-[10px] px-2 py-0.5" : "text-[11px] px-2.5 py-0.5",
          "font-medium",
          className
        )}
        {...props}
      >
        <CheckCircle2 className={size === "xs" ? "w-2.5 h-2.5 text-emerald-400" : "w-3 h-3 text-emerald-400"} />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full select-none whitespace-nowrap",
        "bg-emerald-50 text-emerald-700 border border-emerald-200/80",
        size === "xs" ? "text-[10.5px] px-2 py-0.5" : "text-xs px-2.5 py-0.5",
        "font-semibold",
        className
      )}
      {...props}
    >
      <CheckCircle2 className={size === "xs" ? "w-3 h-3 text-emerald-600" : "w-3.5 h-3.5 text-emerald-600"} />
      <span>{label}</span>
    </span>
  );
}

/* =========================================================================
   3. VIP TIER BADGE (Badge Gói tin VIP: Kim cương / Vàng / Bạc)
   ========================================================================= */
export interface VipBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tier?: VIPTier | string;
  overlay?: boolean;
  size?: "xs" | "sm";
}

export function VipBadge({
  tier = "NORMAL",
  overlay = false,
  size = "xs",
  className,
  ...props
}: VipBadgeProps) {
  if (!tier || tier === "NORMAL") return null;

  const iconSize = size === "xs" ? "w-2.5 h-2.5" : "w-3 h-3";

  // Cấu hình nhãn và icon theo ngữ cảnh (overlay trắng trên nền tối/ảnh, có màu chuẩn trên nền sáng)
  const tierConfig: Record<string, { label: string; icon: React.ReactNode }> = {
    VIP_DIAMOND: {
      label: "VIP Kim Cương",
      icon: <Gem className={cn(iconSize, overlay ? "text-white" : "text-rose-600")} />,
    },
    VIP_GOLD: {
      label: "VIP Vàng",
      icon: <Crown className={cn(iconSize, overlay ? "text-white" : "text-amber-600")} />,
    },
    VIP_SILVER: {
      label: "VIP Bạc",
      icon: <ShieldCheck className={cn(iconSize, overlay ? "text-white" : "text-slate-600")} />,
    },
  };

  const current = tierConfig[tier] || tierConfig.VIP_SILVER;

  if (overlay) {
    // Trên nền ảnh: Nền màu đỏ đậm trầm (#c82b21), trong suốt nhẹ (/85) với kính mờ và viền trắng mờ
    const overlayStyle =
      tier === "VIP_DIAMOND"
        ? "bg-[#c82b21]/85 backdrop-blur-xs text-white border border-white/20 shadow-xs"
        : tier === "VIP_GOLD"
        ? "bg-amber-600/85 backdrop-blur-xs text-white border border-white/20 shadow-xs"
        : "bg-slate-800/85 backdrop-blur-xs text-white border border-white/20 shadow-xs";

    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full select-none font-bold whitespace-nowrap",
          size === "xs" ? "text-[10px] px-2 py-0.5" : "text-[11px] px-2.5 py-0.5",
          overlayStyle,
          className
        )}
        {...props}
      >
        {current.icon}
        <span>{current.label}</span>
      </span>
    );
  }

  // Trên nền sáng (Dashboard, trang chi tiết, popup)
  const lightStyle =
    tier === "VIP_DIAMOND"
      ? "bg-red-50 text-red-700 border border-red-200/80"
      : tier === "VIP_GOLD"
      ? "bg-amber-50/80 text-amber-700 border border-amber-200/70"
      : "bg-slate-100 text-slate-700 border border-slate-200";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full select-none font-semibold whitespace-nowrap",
        size === "xs" ? "text-[10.5px] px-2 py-0.5" : "text-xs px-2.5 py-0.5",
        lightStyle,
        className
      )}
      {...props}
    >
      {current.icon}
      <span>{current.label}</span>
    </span>
  );
}

/* =========================================================================
   4. LISTING STATUS BADGE (Badge Trạng thái tin đăng cho Dashboard / Quản lý)
   ========================================================================= */
export interface ListingStatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  status: ListingStatus | string;
  size?: "xs" | "sm";
}

export function ListingStatusBadge({
  status,
  size = "xs",
  className,
  ...props
}: ListingStatusBadgeProps) {
  const statusConfig: Record<string, { label: string; style: string }> = {
    PUBLISHED: {
      label: "Đang hiển thị",
      style: "bg-emerald-50 text-emerald-700 border border-emerald-200/80",
    },
    ACTIVE: {
      label: "Đang hiển thị",
      style: "bg-emerald-50 text-emerald-700 border border-emerald-200/80",
    },
    PENDING: {
      label: "Chờ duyệt",
      style: "bg-amber-50 text-amber-700 border border-amber-200/80",
    },
    PENDING_APPROVAL: {
      label: "Chờ duyệt",
      style: "bg-amber-50 text-amber-700 border border-amber-200/80",
    },
    PENDING_PAYMENT: {
      label: "Chờ thanh toán",
      style: "bg-sky-50 text-sky-700 border border-sky-200/80",
    },
    DRAFT: {
      label: "Bản nháp",
      style: "bg-slate-100 text-slate-600 border border-slate-200",
    },
    EXPIRED: {
      label: "Hết hạn",
      style: "bg-slate-100 text-slate-600 border border-slate-200",
    },
    REJECTED: {
      label: "Không duyệt",
      style: "bg-rose-50 text-rose-700 border border-rose-200/80",
    },
    HIDDEN: {
      label: "Đã ẩn",
      style: "bg-slate-100 text-slate-500 border border-slate-200",
    },
  };

  const current = statusConfig[status] || {
    label: status,
    style: "bg-slate-100 text-slate-600 border border-slate-200",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full select-none font-medium whitespace-nowrap",
        size === "xs" ? "text-[10px] px-2 py-0.5" : "text-xs px-2.5 py-0.5",
        current.style,
        className
      )}
      {...props}
    >
      {current.label}
    </span>
  );
}
