"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { ChevronDown, Check, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DropdownOption {
  label: string;
  value: string;
  sublabel?: string;
  count?: number;
  disabled?: boolean;
}

interface CustomDropdownProps {
  label?: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  variant?: "hero-dark" | "filter-white" | "form";
  disabled?: boolean;
  error?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  popoverFullWidth?: boolean;
  /** Extra classes for the popover, e.g. to open it towards the left on small screens */
  popoverClassName?: string;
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
  error,
  searchable,
  searchPlaceholder = "Tìm kiếm...",
  popoverFullWidth,
  popoverClassName,
}: CustomDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);
  const displayLabel = selectedOption ? selectedOption.label : placeholder;
  const isPlaceholder = !selectedOption || selectedOption.value === "";

  const isHero = variant === "hero-dark";
  const isForm = variant === "form";

  // Auto-enable search if there are many options in form mode, or if explicitly requested
  const isSearchEnabled =
    searchable !== undefined ? searchable : isForm && options.length > 8;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      // Focus search input on open if searchable
      if (isSearchEnabled) {
        setTimeout(() => searchInputRef.current?.focus(), 50);
      }
    } else {
      setSearchQuery("");
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return options;
    const query = searchQuery.toLowerCase().trim();
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(query) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(query))
    );
  }, [options, searchQuery]);

  return (
    <div className={cn("relative", isOpen ? "z-[60]" : "z-10", className)} ref={dropdownRef}>
      {label && (
        <label
          className={cn(
            "block font-semibold mb-1.5 select-none",
            isForm
              ? "text-xs text-slate-700"
              : isHero
              ? "text-[11px] text-white/80"
              : "text-[11px] text-slate-600"
          )}
        >
          {label}
        </label>
      )}

      {/* Button Trigger */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "w-full flex items-center justify-between gap-2 rounded-lg border transition-all select-none text-left",
          isForm
            ? "px-3.5 py-2 min-h-[40px] text-xs sm:text-sm bg-white shadow-xs"
            : "h-9 px-3 text-xs font-medium",
          disabled
            ? "cursor-not-allowed"
            : "cursor-pointer",
          isHero
          ? "bg-white text-slate-900 border-slate-200 hover:border-slate-300 shadow-xs focus:ring-1 focus:ring-red-200"
          : isForm
          ? cn(
              "bg-white border-slate-300 text-slate-800 hover:border-slate-400",
              isPlaceholder && "text-slate-400 font-normal",
              error && "border-rose-500 focus:border-rose-500"
            )
          : "bg-slate-50 hover:bg-slate-100/80 text-slate-800 border-slate-300 focus:border-[#e03c31] focus:bg-white shadow-2xs",
          isOpen && "ring-1 ring-[#e03c31] border-[#e03c31]"
        )}
      >
        <span className="truncate">{displayLabel}</span>
        <ChevronDown
          className={cn(
            "w-4 h-4 shrink-0 text-slate-400 transition-transform duration-150",
            isOpen && "rotate-180 text-[#e03c31]"
          )}
        />
      </button>

      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}

      {/* Dropdown Menu Popover */}
      {isOpen && !disabled && (
        <div
          className={cn(
            "absolute top-full left-0 mt-1.5 bg-white rounded-xl shadow-2xl border border-slate-200/90 py-1.5 z-[100] animate-in fade-in zoom-in-95 duration-100",
            isForm || popoverFullWidth
              ? "w-full min-w-[220px]"
              : "w-full min-w-[200px] max-w-[320px]",
            popoverClassName
          )}
        >
          {/* Search bar inside popover */}
          {isSearchEnabled && (
            <div className="px-2.5 pb-1.5 pt-0.5 border-b border-slate-100">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 absolute left-2.5 text-slate-400 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-7 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#e03c31] focus:bg-white transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Options List */}
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-50">
            {filteredOptions.length === 0 ? (
              <div className="px-3.5 py-4 text-center text-xs text-slate-400">
                Không tìm thấy kết quả
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={opt.disabled}
                    onClick={() => {
                      onChange(opt.value);
                      setIsOpen(false);
                    }}
                    className={cn(
                      "w-full flex items-center justify-between px-3.5 py-2 text-xs text-left transition-colors cursor-pointer select-none",
                      opt.disabled && "opacity-40 cursor-not-allowed",
                      isSelected
                        ? "bg-red-50 text-[#e03c31] font-semibold"
                        : "text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-medium"
                    )}
                  >
                    <div className="flex flex-col min-w-0 pr-2">
                      <span className="truncate">{opt.label}</span>
                      {opt.sublabel && (
                        <span className="text-[11px] text-slate-400 font-normal truncate mt-0.5">
                          {opt.sublabel}
                        </span>
                      )}
                    </div>
                    {isSelected && (
                      <Check className="w-4 h-4 text-[#e03c31] shrink-0 ml-2" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
