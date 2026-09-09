import React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "verified" | "diamond" | "gold" | "silver" | "outline" | "danger" | "success";
}

export function Badge({ className, variant = "default", children, ...props }: BadgeProps) {
  const variantStyles = {
    default: "bg-slate-100 text-slate-800",
    verified: "bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold",
    diamond: "bg-[#e03c31] text-white font-bold tracking-wide shadow-xs",
    gold: "bg-amber-500 text-white font-bold tracking-wide shadow-xs",
    silver: "bg-slate-700 text-white font-semibold",
    outline: "border border-slate-300 text-slate-700 bg-white",
    danger: "bg-rose-50 text-rose-700 border border-rose-200 font-medium",
    success: "bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium leading-none select-none",
        variantStyles[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

