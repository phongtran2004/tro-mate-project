"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Gift,
  Ticket,
  History,
  Inbox,
  ArrowUpRight,
  ArrowDownLeft,
  Check,
  Clock,
  Loader2,
  BadgeCheck,
  AlertCircle,
  Percent,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  useGetMyTransactionsQuery,
  useGetMySpendingQuery,
  useGetWalletMeQuery,
  useGetMyVouchersQuery,
  useGetMyEntitlementQuery,
  useGetMySubscriptionsQuery,
  MembershipVoucher,
} from "@/store/api/billingApi";
import { useGetBoostQuotaQuery } from "@/store/api/listingApi";
import { formatCurrency } from "@/lib/utils";

/**
 * Groups MembershipVouchers by their `amount` value so the UI can show
 * "N voucher còn dùng được" for each denomination, sorted by nearest expiry first.
 */
function groupVouchers(vouchers: MembershipVoucher[]) {
  const map = new Map<
    number,
    { amount: number; active: MembershipVoucher[]; used: MembershipVoucher[] }
  >();

  for (const v of vouchers) {
    if (!map.has(v.amount)) {
      map.set(v.amount, { amount: v.amount, active: [], used: [] });
    }
    const g = map.get(v.amount)!;
    if (v.status === "ACTIVE") {
      g.active.push(v);
    } else {
      g.used.push(v);
    }
  }

  // Sort by nearest expiry within each group
  for (const g of map.values()) {
    g.active.sort(
      (a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime()
    );
    g.used.sort(
      (a, b) =>
        new Date(b.usedAt || b.expiresAt).getTime() -
        new Date(a.usedAt || a.expiresAt).getTime()
    );
  }

  // Return sorted by descending amount (largest first)
  return [...map.values()].sort((a, b) => b.amount - a.amount);
}

const RED_PALETTE = {
  bg: "bg-red-50/70",
  border: "border-red-200",
  badge: "bg-[#e03c31]",
  text: "text-[#e03c31]",
  countText: "text-emerald-600",
};

const MUTED_PALETTE = {
  bg: "bg-slate-50",
  border: "border-slate-200",
  badge: "bg-slate-400",
  text: "text-slate-600",
  countText: "text-slate-500",
};

export default function MembershipManagementPage() {
  const { wallet: fallbackWallet, isAuthenticated } = useAuth();
  const [filterView, setFilterView] = useState<"active" | "used">("active");

  const { data: walletApi } = useGetWalletMeQuery(undefined, {
    skip: !isAuthenticated,
  });
  const { data: txData, isLoading: isTxLoading } = useGetMyTransactionsQuery(
    { page: 1, limit: 20 },
    { skip: !isAuthenticated }
  );
  const { data: spending } = useGetMySpendingQuery(undefined, { skip: !isAuthenticated });

  // Fetch vouchers with status=all so we can separate active and used
  const {
    data: rawVouchers = [],
    isLoading: isVouchersLoading,
  } = useGetMyVouchersQuery({ status: "all" }, { skip: !isAuthenticated });

  const {
    data: entitlement,
    isLoading: isEntitlementLoading,
  } = useGetMyEntitlementQuery(undefined, { skip: !isAuthenticated });

  const {
    data: boostQuota,
    isLoading: isBoostLoading,
  } = useGetBoostQuotaQuery(undefined, { skip: !isAuthenticated });

  const { data: subscriptions = [] } = useGetMySubscriptionsQuery(undefined, {
    skip: !isAuthenticated,
  });

  const mainBalance =
    walletApi?.balance !== undefined
      ? walletApi.balance
      : fallbackWallet.mainBalance;
  const transactions = txData?.items || [];

  // Active subscription
  const activeSub = useMemo(() => {
    const now = Date.now();
    return (
      subscriptions
        .filter(
          (s) => s.status === "ACTIVE" && new Date(s.endAt).getTime() > now
        )
        .sort(
          (a, b) =>
            (b.membershipPackage?.priorityLevel || 0) -
            (a.membershipPackage?.priorityLevel || 0)
        )[0] ?? null
    );
  }, [subscriptions]);

  // Vouchers grouped
  const voucherGroups = useMemo(() => groupVouchers(rawVouchers), [rawVouchers]);
  const activeVoucherGroups = useMemo(
    () => voucherGroups.filter((g) => g.active.length > 0),
    [voucherGroups]
  );
  const usedVoucherGroups = useMemo(
    () => voucherGroups.filter((g) => g.used.length > 0),
    [voucherGroups]
  );

  const totalActiveCashVouchers = useMemo(
    () => activeVoucherGroups.reduce((sum, g) => sum + g.active.length, 0),
    [activeVoucherGroups]
  );
  const totalActiveCashAmount = useMemo(
    () => activeVoucherGroups.reduce((sum, g) => sum + g.amount * g.active.length, 0),
    [activeVoucherGroups]
  );

  // VIP Activation Quota Perks
  const freeQuotaLimit = entitlement?.freeQuotaLimit || 0;
  const freeActivationsUsed = entitlement?.freeActivationsUsed || 0;
  const freeActivationsRemaining = Math.max(
    0,
    entitlement?.freeActivationsRemaining !== undefined
      ? entitlement.freeActivationsRemaining
      : freeQuotaLimit - freeActivationsUsed
  );
  const allowedTier = entitlement?.allowedTier;
  const tierLabel = useMemo(() => {
    if (allowedTier === "VIP_DIAMOND") return "VIP Kim Cương";
    if (allowedTier === "VIP_GOLD") return "VIP Vàng";
    if (allowedTier === "VIP_SILVER") return "VIP Bạc";
    return "VIP";
  }, [allowedTier]);

  const hasActiveVipQuota = freeQuotaLimit > 0 && freeActivationsRemaining > 0;
  const hasExhaustedVipQuota = freeQuotaLimit > 0 && freeActivationsRemaining === 0;

  // Spotlight Push Quota Perks
  const spotlightLimit =
    boostQuota?.freeBoostsLimit ?? entitlement?.spotlightBoostsLimit ?? 0;
  const spotlightUsed =
    boostQuota?.freeBoostsUsed ?? entitlement?.spotlightBoostsUsed ?? 0;
  const spotlightRemaining =
    boostQuota?.freeBoostsRemaining ?? entitlement?.spotlightBoostsRemaining ?? 0;
  const hasActiveSpotlight = spotlightLimit > 0 && spotlightRemaining > 0;
  const hasExhaustedSpotlight = spotlightLimit > 0 && spotlightRemaining === 0;

  // Discount Perk
  const discountPercent = entitlement?.discountPercent || 0;
  const hasActiveDiscount = discountPercent > 0;

  // Total active perks count (chỉ tính các vé lượt có thể sử dụng: vé VIP, vé đẩy tin; KHÔNG tính chiết khấu %)
  const activePerksCount =
    (hasActiveVipQuota ? 1 : 0) +
    (hasActiveSpotlight ? 1 : 0);

  const totalActiveVouchers = totalActiveCashVouchers + activePerksCount;

  const totalUsedVouchersCount =
    usedVoucherGroups.reduce((sum, g) => sum + g.used.length, 0) +
    (hasExhaustedVipQuota ? 1 : 0);

  const isDataLoading =
    isVouchersLoading || isEntitlementLoading || isBoostLoading;

  const expiryFormatted = useMemo(() => {
    const end = entitlement?.subscriptionEndAt || activeSub?.endAt;
    if (!end) return null;
    return new Date(end).toLocaleDateString("vi-VN");
  }, [entitlement, activeSub]);

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Gói dịch vụ & Ví tiền
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Quản lý số dư, vouchers ưu đãi và lịch sử thanh toán dịch vụ
          </p>
        </div>
        <Link
          href="/bang-gia"
          className="inline-flex items-center gap-1.5 bg-[#e03c31] hover:bg-[#c82b21] text-white px-3.5 py-2 rounded-lg text-xs font-bold shadow-xs transition-colors"
        >
          <Gift className="w-4 h-4" /> Xem bảng giá VIP
        </Link>
      </div>

      {/* Balance Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <p className="text-xs text-slate-500 font-medium">
            Tài khoản chính (Ví Trọ Mate)
          </p>
          <p className="text-xl sm:text-2xl font-bold text-slate-900">
            {formatCurrency(mainBalance)}
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <p className="text-xs text-slate-500 font-medium">Voucher đang có hiệu lực</p>
          {isDataLoading ? (
            <div className="flex items-center gap-2 pt-1">
              <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
              <span className="text-xs text-slate-400">Đang tải…</span>
            </div>
          ) : (
            <p className="text-xl sm:text-2xl font-bold text-[#e03c31]">
              {totalActiveVouchers}{" "}
              <span className="text-sm font-semibold">voucher</span>
            </p>
          )}
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <p className="text-xs text-slate-500 font-medium">
            Tổng giá trị voucher còn lại
          </p>
          {isDataLoading ? (
            <div className="flex items-center gap-2 pt-1">
              <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
            </div>
          ) : (
            <p className="text-xl sm:text-2xl font-bold text-emerald-600">
              {formatCurrency(totalActiveCashAmount)}
            </p>
          )}
        </div>

        {/* Chi phí đã trả cho nền tảng: số liệu tính trên máy chủ từ các giao dịch thành công */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <p className="text-xs text-slate-500 font-medium">
            Chi phí dịch vụ{" "}
            {spending
              ? new Date(spending.monthStart).toLocaleDateString("vi-VN", { month: "numeric", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" })
              : "tháng này"}
          </p>
          <p className="text-xl sm:text-2xl font-bold text-slate-900">
            {formatCurrency(spending?.thisMonth.total ?? 0)}
          </p>
          <p className="text-[11px] text-slate-500">
            Quảng cáo tin {formatCurrency(spending?.thisMonth.advertising ?? 0)} · Hội viên{" "}
            {formatCurrency(spending?.thisMonth.membership ?? 0)}
          </p>
          <p className="text-[11px] text-slate-400">
            Tổng đã chi: <strong className="text-slate-600">{formatCurrency(spending?.allTime.total ?? 0)}</strong>
          </p>
        </div>
      </div>

      {/* Membership Discount Privilege Banner (Đặc quyền tự động, không tính là voucher) */}
      {hasActiveDiscount && (
        <div className="bg-red-50/60 border border-red-200/90 rounded-xl p-4 sm:p-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#e03c31] text-white rounded-lg shrink-0">
              <Percent className="w-4 h-4" />
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-slate-900 text-sm">
                  Đặc quyền Hội viên: Giảm {discountPercent}% chi phí gói VIP
                </h3>
                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-200">
                  Đang kích hoạt • Áp dụng tự động
                </span>
              </div>
              <p className="text-slate-500 text-[11px]">
                Hệ thống tự động trừ {discountPercent}% khi bạn đăng tin hoặc nâng cấp gói hiển thị VIP (không giới hạn số lượt).
              </p>
            </div>
          </div>
          {expiryFormatted && (
            <span className="text-[11px] text-slate-500 shrink-0 flex items-center gap-1 bg-white/80 px-2.5 py-1 rounded-lg border border-slate-200 self-start sm:self-auto">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              HSD cùng gói: <strong className="text-slate-700">{expiryFormatted}</strong>
            </span>
          )}
        </div>
      )}

      {/* Per-user Membership Vouchers & Benefits */}
      <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between max-sm:flex-wrap max-sm:gap-2">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <Ticket className="w-4 h-4 text-[#e03c31]" />
            <span>Voucher Hội viên của bạn</span>
          </h2>
          <div className="flex items-center gap-2 max-sm:flex-wrap max-sm:whitespace-nowrap">
            {totalUsedVouchersCount > 0 && (
              <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setFilterView("active")}
                  className={`px-2 py-0.5 rounded-md transition-colors ${
                    filterView === "active"
                      ? "bg-white text-slate-900 shadow-2xs font-bold"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Còn hạn ({totalActiveVouchers})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterView("used")}
                  className={`px-2 py-0.5 rounded-md transition-colors ${
                    filterView === "used"
                      ? "bg-white text-slate-900 shadow-2xs font-bold"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Đã sử dụng ({totalUsedVouchersCount})
                </button>
              </div>
            )}
            {filterView === "active" && totalActiveVouchers > 0 && (
              <span className="text-[11px] font-bold bg-red-50 text-[#e03c31] border border-red-200 px-2 py-0.5 rounded-full">
                {totalActiveVouchers} voucher còn dùng được
              </span>
            )}
          </div>
        </div>

        {isDataLoading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-xs">Đang tải voucher…</span>
          </div>
        ) : filterView === "active" ? (
          /* ACTIVE VOUCHERS & PERKS */
          totalActiveVouchers === 0 ? (
            <div className="py-8 text-center space-y-2">
              <Ticket className="w-10 h-10 text-slate-200 mx-auto" />
              <p className="text-xs font-semibold text-slate-500">
                Bạn chưa có voucher nào
              </p>
              <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                Mua gói hội viên VIP Pro hoặc Kim Cương để nhận voucher dịch vụ
                đăng tin miễn phí.
              </p>
              <Link
                href="/bang-gia"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#e03c31] hover:underline mt-1"
              >
                <ArrowUpRight className="w-3 h-3" /> Xem bảng giá
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {/* 1. Cash Vouchers */}
              {activeVoucherGroups.map((group) => {
                const pal = RED_PALETTE;
                const nearestExpiry = group.active[0]
                  ? new Date(group.active[0].expiresAt)
                  : null;
                return (
                  <div
                    key={`cash-${group.amount}`}
                    className={`p-4 ${pal.bg} rounded-xl border ${pal.border} space-y-2.5`}
                  >
                    {/* Badge */}
                    <div className="flex items-center justify-between">
                      <span
                        className={`${pal.badge} text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full`}
                      >
                        -{formatCurrency(group.amount)}
                      </span>
                      <span className="text-[10px] font-bold bg-white/70 text-slate-600 px-2 py-0.5 rounded-full border border-slate-200">
                        Mỗi voucher dùng 1 lần
                      </span>
                    </div>

                    {/* Amount headline */}
                    <div>
                      <p className={`text-lg font-bold ${pal.text}`}>
                        {formatCurrency(group.amount)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Áp dụng cho gói VIP / đăng tin
                      </p>
                    </div>

                    {/* Remaining count */}
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <BadgeCheck className="w-3.5 h-3.5 text-emerald-500" />
                      <span>
                        Còn{" "}
                        <strong className="text-emerald-600">
                          {group.active.length}
                        </strong>{" "}
                        voucher có thể dùng
                      </span>
                    </div>

                    {/* Nearest expiry */}
                    {nearestExpiry && (
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <Clock className="w-3 h-3" />
                        <span>
                          HSD gần nhất:{" "}
                          {nearestExpiry.toLocaleDateString("vi-VN")}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* 2. Free VIP Activations Quota */}
              {hasActiveVipQuota && (
                <div
                  className={`p-4 ${RED_PALETTE.bg} rounded-xl border ${RED_PALETTE.border} space-y-2.5`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`${RED_PALETTE.badge} text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full`}
                    >
                      Miễn phí 100%
                    </span>
                    <span className="text-[10px] font-bold bg-white/70 text-slate-600 px-2 py-0.5 rounded-full border border-slate-200">
                      Vé {tierLabel}
                    </span>
                  </div>

                  <div>
                    <p className={`text-lg font-bold ${RED_PALETTE.text}`}>
                      {freeQuotaLimit} lượt {tierLabel}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Kích hoạt hoặc nâng cấp tin đăng VIP miễn phí
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <BadgeCheck className="w-3.5 h-3.5 text-emerald-500" />
                    <span>
                      Còn{" "}
                      <strong className="text-emerald-600">
                        {freeActivationsRemaining}
                      </strong>{" "}
                      lượt có thể dùng
                    </span>
                  </div>

                  {expiryFormatted && (
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <Clock className="w-3 h-3" />
                      <span>HSD cùng gói: {expiryFormatted}</span>
                    </div>
                  )}
                </div>
              )}

              {/* 3. Free Spotlight Push Quota */}
              {hasActiveSpotlight && (
                <div
                  className={`p-4 ${RED_PALETTE.bg} rounded-xl border ${RED_PALETTE.border} space-y-2.5`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`${RED_PALETTE.badge} text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full`}
                    >
                      Đẩy tin Spotlight
                    </span>
                    <span className="text-[10px] font-bold bg-white/70 text-slate-600 px-2 py-0.5 rounded-full border border-slate-200">
                      Đặc quyền hội viên
                    </span>
                  </div>

                  <div>
                    <p className={`text-lg font-bold ${RED_PALETTE.text}`}>
                      {spotlightLimit} lượt đẩy tin Spotlight
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Đưa tin trọ lên vị trí nổi bật Spotlight 60 phút
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <BadgeCheck className="w-3.5 h-3.5 text-emerald-500" />
                    <span>
                      Còn{" "}
                      <strong className="text-emerald-600">
                        {spotlightRemaining}
                      </strong>{" "}
                      lượt có thể dùng
                    </span>
                  </div>

                  {expiryFormatted && (
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <Clock className="w-3 h-3" />
                      <span>HSD cùng gói: {expiryFormatted}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        ) : (
          /* USED / EXHAUSTED VOUCHERS */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {/* Exhausted VIP activations */}
            {hasExhaustedVipQuota && (
              <div
                className={`p-4 ${MUTED_PALETTE.bg} rounded-xl border ${MUTED_PALETTE.border} space-y-2.5 opacity-75`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`${MUTED_PALETTE.badge} text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full`}
                  >
                    Vé {tierLabel}
                  </span>
                  <span className="text-[10px] font-bold bg-red-100 text-red-700 px-2 py-0.5 rounded-full border border-red-200">
                    Đã dùng hết
                  </span>
                </div>
                <div>
                  <p className={`text-lg font-bold ${MUTED_PALETTE.text} line-through`}>
                    {freeQuotaLimit} lượt {tierLabel}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Đã sử dụng {freeActivationsUsed}/{freeQuotaLimit} lượt trong chu kỳ gói
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>HSD cùng gói: {expiryFormatted}</span>
                </div>
              </div>
            )}

            {/* Used Cash Vouchers */}
            {usedVoucherGroups.map((group) => {
              const latestUsed = group.used[0];
              return (
                <div
                  key={`used-${group.amount}`}
                  className={`p-4 ${MUTED_PALETTE.bg} rounded-xl border ${MUTED_PALETTE.border} space-y-2.5 opacity-75`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`${MUTED_PALETTE.badge} text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full`}
                    >
                      -{formatCurrency(group.amount)}
                    </span>
                    <span className="text-[10px] font-bold bg-red-100 text-red-700 px-2 py-0.5 rounded-full border border-red-200">
                      Đã sử dụng ({group.used.length})
                    </span>
                  </div>

                  <div>
                    <p className={`text-lg font-bold ${MUTED_PALETTE.text} line-through`}>
                      {formatCurrency(group.amount)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Đã được áp dụng thanh toán dịch vụ
                    </p>
                  </div>

                  {latestUsed?.usedAt && (
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <Clock className="w-3 h-3 text-slate-400" />
                      <span>
                        Sử dụng ngày:{" "}
                        {new Date(latestUsed.usedAt).toLocaleDateString("vi-VN")}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <p className="text-[11px] text-slate-400 border-t border-slate-100 pt-3">
          * Voucher và quyền lợi được cấp tự động khi mua gói hội viên trả phí. Mỗi voucher
          dùng được 1 lần và hết hiệu lực khi gói hội viên kết thúc.
        </p>
      </div>

      {/* Transaction History */}
      <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-600" />
          <span>Lịch sử giao dịch ví</span>
        </h2>

        {isTxLoading ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Đang tải lịch sử giao dịch...
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-10 text-center text-slate-400 space-y-2">
            <Inbox className="w-8 h-8 mx-auto text-slate-300" />
            <p className="text-xs font-semibold text-slate-600">
              Chưa có giao dịch nào
            </p>
            <p className="text-[11px] text-slate-400">
              Lịch sử nạp tiền, thanh toán gói tin đăng sẽ được ghi nhận tại
              đây.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {transactions.map((tx: any) => {
              const isPositive =
                tx.type === "DEPOSIT" || tx.type === "REFUND";
              const isCompleted = tx.status === "COMPLETED";

              return (
                <div
                  key={tx.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        isPositive
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {isPositive ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs sm:text-sm">
                        {tx.type === "DEPOSIT"
                          ? "Nạp tiền vào ví (VietQR / PayOS)"
                          : tx.type === "MEMBERSHIP_PAYMENT"
                          ? "Thanh toán gói Hội viên"
                          : tx.type === "LISTING_PACKAGE_PAYMENT"
                          ? "Thanh toán gói đẩy tin / ghim tin"
                          : tx.type === "WITHDRAWAL"
                          ? "Rút tiền về ngân hàng"
                          : "Hoàn tiền giao dịch"}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Mã GD: #{tx.referenceCode || tx.id.slice(0, 8)} ·{" "}
                        {new Date(tx.createdAt).toLocaleDateString("vi-VN", {
                          hour: "2-digit",
                          minute: "2-digit",
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p
                      className={`font-bold text-xs sm:text-sm ${
                        isPositive ? "text-emerald-600" : "text-slate-900"
                      }`}
                    >
                      {isPositive
                        ? `+${formatCurrency(tx.amount)}`
                        : `-${formatCurrency(tx.amount)}`}
                    </p>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                        isCompleted
                          ? "text-emerald-600 bg-emerald-50 border border-emerald-200"
                          : tx.status === "PENDING"
                          ? "text-amber-600 bg-amber-50 border border-amber-200"
                          : "text-red-600 bg-red-50 border border-red-200"
                      }`}
                    >
                      {isCompleted
                        ? "Thành công"
                        : tx.status === "PENDING"
                        ? "Chờ xử lý"
                        : "Thất bại"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
