"use client";

import React from "react";

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  subLabel?: string;
  size?: "sm" | "md";
  disabled?: boolean;
  className?: string;
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  subLabel,
  size = "md",
  disabled = false,
  className = "",
}: ToggleSwitchProps) {
  const isSm = size === "sm";

  return (
    <label
      className={`inline-flex items-center gap-2.5 select-none ${
        disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
      } ${className}`}
    >
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={`relative inline-flex shrink-0 transition-colors duration-200 ease-in-out rounded-full border-2 border-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e03c31] focus-visible:ring-offset-2 ${
          isSm ? "h-5 w-9" : "h-6 w-11"
        } ${checked ? "bg-[#e03c31]" : "bg-slate-300 hover:bg-slate-400"}`}
      >
        <span
          className={`pointer-events-none inline-block rounded-full bg-white shadow-md transform ring-0 transition duration-200 ease-in-out ${
            isSm ? "h-4 w-4" : "h-5 w-5"
          } ${
            checked
              ? isSm
                ? "translate-x-4"
                : "translate-x-5"
              : "translate-x-0"
          }`}
        />
      </button>

      {(label || subLabel) && (
        <div className="flex flex-col">
          {label && (
            <span className={`font-semibold text-slate-800 ${isSm ? "text-xs" : "text-sm"}`}>
              {label}
            </span>
          )}
          {subLabel && (
            <span className="text-[11px] text-slate-500">{subLabel}</span>
          )}
        </div>
      )}
    </label>
  );
}
