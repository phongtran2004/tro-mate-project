"use client";

import React, { useState, useRef, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";

export interface DropdownOption {
  label: string;
  value: string;
  count?: number;
}

interface CustomDropdownProps {
  label?: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  variant?: "hero-dark" | "filter-white";
  disabled?: boolean;
}

export function CustomDropdown({
  label,
  value,
  options,
  onChange,
  placeholder = "Chọn...",
  className = "",
  variant = "filter-white",
  disabled = false,
}: CustomDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);
  const displayLabel = selectedOption ? selectedOption.label : placeholder;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const isHero = variant === "hero-dark";

  return (
    <div className={`relative ${isOpen ? "z-40" : "z-10"} ${className}`} ref={dropdownRef}>
      {label && (
        <label className={`block text-[11px] font-semibold mb-1 ${isHero ? "text-white/80" : "text-slate-600"}`}>
          {label}
        </label>
      )}

      {/* Button Trigger */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-all cursor-pointer select-none text-left ${
          disabled
            ? "opacity-50 cursor-not-allowed bg-slate-100 border-slate-200 text-slate-400"
            : isHero
            ? "bg-white text-slate-900 border-slate-200 hover:border-slate-300 shadow-xs focus:ring-1 focus:ring-red-200"
            : "bg-slate-50 hover:bg-slate-100/80 text-slate-800 border-slate-300 focus:border-[#e03c31] focus:bg-white shadow-2xs"
        } ${isOpen ? "ring-1 ring-[#e03c31] border-[#e03c31]" : ""}`}
      >
        <span className="truncate">{displayLabel}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-slate-400 transition-transform duration-150 ${
            isOpen ? "rotate-180 text-[#e03c31]" : ""
          }`}
        />
      </button>

      {/* Dropdown Menu Popover */}
      {isOpen && !disabled && (
        <div className="absolute top-full left-0 mt-1.5 w-full min-w-[200px] max-w-[320px] bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 max-h-60 overflow-y-auto">
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2 text-xs text-left transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-red-50 text-[#e03c31] font-bold"
                    : "text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-medium"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && <Check className="w-3.5 h-3.5 text-[#e03c31] shrink-0 ml-2" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
