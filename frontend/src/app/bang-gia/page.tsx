"use client";

import React, { useState, useSyncExternalStore } from "react";
import {
  Check,
  Crown,
  Ticket,
  CreditCard,
  ArrowUpCircle,
  RefreshCw,
  Info,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { useGetMembershipPackagesQuery } from "@/store/api/catalogApi";
import {
  usePurchaseMembershipMutation,
  useUpgradeMembershipMutation,
  useGetMySubscriptionsQuery,
} from "@/store/api/billingApi";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { DepositModal } from "@/components/billing/DepositModal";
import { toast } from "sonner";
import confetti from "canvas-confetti";

// ─── Types ────────────────────────────────────────────────────────────────────
type ActionKind = "buy" | "renew" | "upgrade" | "downgrade";

interface PkgDisplay {
  id: string;
  name: string;
  tagline: string;
  monthlyPrice: number;
  originalPrice: number;
  discountPercent: number;
  priorityLevel: number;
  isPopular: boolean;
  features: string[];
  benefits: string[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function proratedCredit(
  price: number,
  durationDays: number,
  endAt: string
): number {
  const msRemaining = new Date(endAt).getTime() - Date.now();
  const daysRemaining = Math.max(0, msRemaining / (24 * 60 * 60 * 1000));
  const dailyRate = price / durationDays;
  return Math.floor(dailyRate * daysRemaining);
}

// Liên kết "Nạp tiền ngay" ở các luồng thanh toán trỏ tới /bang-gia?action=nap-tien.
function subscribeToUrl(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
}
const isDepositLink = () =>
  new URLSearchParams(window.location.search).get("action") === "nap-tien";
const notDepositLinkOnServer = () => false;

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function PricingPage() {
  const { wallet, isAuthenticated, openAuthModal } = useAuth();
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);

  // Vào trang từ liên kết nạp tiền và đã đăng nhập: mở sẵn hộp thoại nạp tiền (một lần).
  const openedFromDepositLink = useSyncExternalStore(
    subscribeToUrl,
    isDepositLink,
    notDepositLinkOnServer
  );
  const [depositLinkDismissed, setDepositLinkDismissed] = useState(false);
  const showDepositModal =
    isDepositModalOpen ||
    (isAuthenticated && openedFromDepositLink && !depositLinkDismissed);

  const { data: dbPackages, isLoading: isPkgLoading } =
    useGetMembershipPackagesQuery();
  const { data: mySubscriptions = [] } = useGetMySubscriptionsQuery(
    undefined,
    { skip: !isAuthenticated }
  );

  const [purchaseMembership, { isLoading: isPurchasing }] =
    usePurchaseMembershipMutation();
  const [upgradeMembership, { isLoading: isUpgrading }] =
    useUpgradeMembershipMutation();

  const isActioning = isPurchasing || isUpgrading;

  // Active subscription — highest-priority, not yet expired
  const activeSub = React.useMemo(() => {
    const now = Date.now();
    return (
      mySubscriptions
        .filter(
          (s) => s.status === "ACTIVE" && new Date(s.endAt).getTime() > now
        )
        .sort(
          (a, b) =>
            b.membershipPackage.priorityLevel -
            a.membershipPackage.priorityLevel
        )[0] ?? null
    );
  }, [mySubscriptions]);

  const activeLevel = activeSub?.membershipPackage.priorityLevel ?? -1;
  const activeEndAt = activeSub?.endAt ?? null;

  // All packages — always show all three columns
  const packages = React.useMemo<PkgDisplay[]>(() => {
    if (!dbPackages?.length) return [];
    return dbPackages.map((pkg) => {
      const monthlyPrice = Number(pkg.price);
      const originalPrice = Math.round((monthlyPrice * 1.35) / 10000) * 10000;
      const discountPercent = Math.round(
        ((originalPrice - monthlyPrice) / originalPrice) * 100
      );

      // Derive honest features from actual benefits returned by backend
      const freeListing = pkg.benefits?.find((b) => b.type === "FREE_LISTING");
      const listingDiscount = pkg.benefits?.find(
        (b) => b.type === "LISTING_DISCOUNT"
      );

      const features: string[] = [
        "Đăng tin thuê phòng không giới hạn (NORMAL)",
      ];

      // Spotlight boost quota theo cấp hội viên
      if (pkg.priorityLevel >= 10) {
        features.push("5 lượt đẩy tin Spotlight 60p miễn phí");
      } else if (pkg.priorityLevel >= 5) {
        features.push("2 lượt đẩy tin Spotlight 60p miễn phí");
      } else {
        features.push("1 lượt đẩy tin Spotlight 60p miễn phí");
      }

      if (freeListing) {
        const tierLabel =
          freeListing.allowedTier === "VIP_DIAMOND"
            ? "VIP Kim Cương"
            : freeListing.allowedTier === "VIP_GOLD"
            ? "VIP Vàng"
            : "VIP Bạc";
        features.push(
          `${Number(freeListing.value)} lượt kích hoạt ${tierLabel} miễn phí / tháng`
        );
      }
      if (listingDiscount) {
        features.push(
          `Giảm ${Number(listingDiscount.value)}% chi phí gói VIP trả phí`
        );
      }

      return {
        id: pkg.id,
        name: pkg.name,
        tagline: pkg.description,
        monthlyPrice,
        originalPrice,
        discountPercent,
        priorityLevel: pkg.priorityLevel,
        isPopular: pkg.priorityLevel === 5,
        features,
        benefits: pkg.benefits?.filter((b) => b.type === "VOUCHER").map((b) => b.description) || [],
      };
    });
  }, [dbPackages]);

  // ─── Modal state ──────────────────────────────────────────────────────────
  const [selectedPkg, setSelectedPkg] = useState<PkgDisplay | null>(null);
  const [actionKind, setActionKind] = useState<ActionKind>("buy");
  const [isModalOpen, setIsModalOpen] = useState(false);

  const upgradeCredit = React.useMemo(() => {
    if (actionKind !== "upgrade" || !activeSub || !selectedPkg) return 0;
    return proratedCredit(
      activeSub.membershipPackage.price,
      activeSub.membershipPackage.durationDays,
      activeSub.endAt
    );
  }, [actionKind, activeSub, selectedPkg]);

  const amountDue = React.useMemo(() => {
    if (actionKind !== "upgrade" || !selectedPkg)
      return selectedPkg?.monthlyPrice ?? 0;
    return Math.max(0, selectedPkg.monthlyPrice - upgradeCredit);
  }, [actionKind, selectedPkg, upgradeCredit]);

  // ─── Per-card action resolution ───────────────────────────────────────────
  function resolveAction(pkg: PkgDisplay): ActionKind {
    if (!isAuthenticated || activeLevel < 0) return "buy";
    if (pkg.priorityLevel === activeLevel) return "renew";
    if (pkg.priorityLevel > activeLevel) return "upgrade";
    return "downgrade"; // lower tier — keep visible but disabled
  }

  function handleCardAction(pkg: PkgDisplay) {
    const kind = resolveAction(pkg);
    if (kind === "downgrade") return; // no-op; button is disabled
    if (!isAuthenticated) {
      openAuthModal("LOGIN");
      return;
    }
    setSelectedPkg(pkg);
    setActionKind(kind);
    setIsModalOpen(true);
  }

  // ─── Confirm ──────────────────────────────────────────────────────────────
  async function handleConfirm() {
    if (!selectedPkg) return;
    try {
      if (actionKind === "upgrade") {
        const res = await upgradeMembership({
          newPackageId: selectedPkg.id,
        }).unwrap();
        confetti({ particleCount: 140, spread: 90, origin: { y: 0.55 } });
        toast.success(
          `⬆️ ${res.message} Hiệu lực đến ${new Date(
            res.subscription.endAt
          ).toLocaleDateString("vi-VN")}.`
        );
      } else {
        const res = await purchaseMembership({
          packageId: selectedPkg.id,
        }).unwrap();
        confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
        toast.success(
          `🎉 ${res.message} Đã thanh toán ${formatCurrency(
            res.transaction.amount
          )}. Hiệu lực đến ${new Date(
            res.subscription.endAt
          ).toLocaleDateString("vi-VN")}.`
        );
      }
      setIsModalOpen(false);
    } catch (err: any) {
      const msg: string =
        err?.data?.message || err?.message || "Thanh toán thất bại";
      if (
        msg.toLowerCase().includes("số dư") ||
        msg.toLowerCase().includes("không đủ")
      ) {
        toast.error("Số dư ví không đủ! Vui lòng nạp thêm tiền.");
        setIsModalOpen(false);
        setIsDepositModalOpen(true);
      } else {
        toast.error(msg);
      }
    }
  }

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">

      {/* Top Banner */}
      <div className="rounded-xl bg-[#b91c1c] text-white p-6 sm:p-10 shadow-xs">
        <div className="max-w-2xl space-y-3">
          <div className="flex items-center gap-2">
            <span className="bg-white text-[#e03c31] text-[11px] font-bold px-2.5 py-0.5 rounded-md">
              MỚI
            </span>
            <span className="text-xs font-semibold text-red-100">
              Gói Hội viên 30 ngày linh hoạt dành cho Chủ trọ
            </span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight">
            Gói Hội viên - Tiết kiệm đến 39%
          </h1>
          <ul className="space-y-1.5 text-xs sm:text-sm text-red-100">
            <li className="flex items-center gap-2">
              <Check className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Kích hoạt tin VIP Bạc/Vàng/Kim Cương miễn phí theo quota tháng</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Giảm giá 10–40% trực tiếp vào mọi giao dịch VIP trả phí</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Voucher dịch vụ đăng tin tặng kèm khi mua gói VIP Pro & Kim Cương</span>
            </li>
          </ul>
          <p className="text-[11px] text-red-200 italic pt-1">
            * Giá các gói bên dưới đã bao gồm ưu đãi ra mắt.
          </p>
        </div>
      </div>

      {/* Wallet Strip */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-lg bg-red-50 text-[#e03c31] border border-red-100 flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Số dư ví khả dụng:</p>
            <p className="text-xl font-bold text-slate-900">
              {formatCurrency(wallet.mainBalance)}
            </p>
          </div>
        </div>
        <Button
          onClick={() => setIsDepositModalOpen(true)}
          variant="primary"
          size="md"
          className="bg-[#e03c31] hover:bg-[#c82b21] font-bold"
        >
          <CreditCard className="w-4 h-4 mr-1.5" /> Nạp tiền vào tài khoản
        </Button>
      </div>

      {/* Active-sub info bar */}
      {activeSub && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-center gap-3 text-xs text-emerald-800">
          <Crown className="w-4 h-4 text-amber-500 shrink-0" />
          <span>
            Bạn đang dùng{" "}
            <strong>{activeSub.membershipPackage.name}</strong> · Hết hạn{" "}
            {new Date(activeSub.endAt).toLocaleDateString("vi-VN")} · Gia
            hạn hoặc nâng cấp bất cứ lúc nào bên dưới.
          </span>
        </div>
      )}

      {/* ── 3-Column Package Cards — always three columns ─────────────────── */}
      {isPkgLoading ? (
        <div className="py-16 text-center text-sm text-slate-400">
          Đang tải danh sách gói hội viên...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 items-stretch">
          {packages.map((pkg) => {
            const kind = resolveAction(pkg);
            const isCurrentPlan = kind === "renew";
            const isDisabled = kind === "downgrade";

            return (
              <div
                key={pkg.id}
                className={`rounded-xl border p-5 sm:p-6 flex flex-col justify-between transition-all duration-150 relative ${
                  isDisabled
                    ? "bg-slate-50 border-slate-200 shadow-none opacity-50"
                    : isCurrentPlan
                    ? "bg-white border-emerald-400 ring-1 ring-emerald-200 shadow-sm"
                    : kind === "upgrade"
                    ? "bg-white border-amber-300 ring-1 ring-amber-100 shadow-sm"
                    : pkg.isPopular
                    ? "bg-white border-[#e03c31] ring-1 ring-red-200 shadow-sm"
                    : "bg-white border-slate-200 shadow-xs hover:border-slate-300"
                }`}
              >
                {/* "ĐANG DÙNG" badge */}
                {isCurrentPlan && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-emerald-500 text-white text-[10px] font-bold px-3 py-0.5 rounded-full shadow whitespace-nowrap">
                    ✓ ĐANG DÙNG ·{" "}
                    {Math.max(
                      0,
                      Math.ceil(
                        (new Date(activeEndAt!).getTime() - Date.now()) /
                          86_400_000
                      )
                    )}{" "}
                    NGÀY CÒN LẠI
                  </div>
                )}

                {/* "BÁN CHẠY NHẤT" badge (only when not current plan) */}
                {!isCurrentPlan && pkg.isPopular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-500 text-white text-[11px] font-bold px-3 py-0.5 rounded-full shadow-xs">
                    BÁN CHẠY NHẤT
                  </div>
                )}

                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-1">
                    {pkg.name}
                  </h3>
                  <p className="text-xs text-slate-500 min-h-[32px]">
                    {pkg.tagline}
                  </p>

                  {/* Price */}
                  <div className="my-4 pb-4 border-b border-slate-100">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-bold text-slate-900">
                        {formatCurrency(pkg.monthlyPrice)}
                      </span>
                      <span className="text-xs text-slate-500">/tháng</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-slate-400 line-through">
                        {formatCurrency(pkg.originalPrice)}
                      </span>
                      <span className="text-[11px] font-bold text-rose-600 bg-rose-50 px-2 rounded">
                        -{pkg.discountPercent}%
                      </span>
                    </div>
                  </div>

                  {/* Voucher benefits */}
                  {pkg.benefits.length > 0 && (
                    <div className="space-y-2 mb-5">
                      <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                        Voucher dịch vụ tặng kèm:
                      </p>
                      <ul className="space-y-1.5 text-xs text-slate-700">
                        {pkg.benefits.map((b, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <div className="w-4 h-4 rounded bg-red-50 text-[#e03c31] flex items-center justify-center shrink-0 mt-0.5">
                              <Ticket className="w-2.5 h-2.5" />
                            </div>
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Feature list */}
                  <div className="space-y-2 mb-5 pt-4 border-t border-slate-100">
                    <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Quyền lợi thực tế:
                    </p>
                    <ul className="space-y-1.5 text-xs text-slate-600">
                      {pkg.features.map((f, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* CTA Button */}
                <div className="pt-4 border-t border-slate-100">
                  <Button
                    onClick={() => handleCardAction(pkg)}
                    disabled={isDisabled}
                    variant="primary"
                    size="md"
                    className={`w-full font-bold transition-colors ${
                      isDisabled
                        ? "!bg-slate-100 !text-slate-400 cursor-not-allowed"
                        : isCurrentPlan
                        ? "bg-emerald-600 hover:bg-emerald-700"
                        : kind === "upgrade"
                        ? "bg-amber-500 hover:bg-amber-600"
                        : pkg.isPopular
                        ? "bg-[#e03c31] hover:bg-[#c82b21]"
                        : "bg-slate-900 hover:bg-slate-800"
                    }`}
                  >
                    {isDisabled ? (
                      "Hạ cấp khi hết hạn"
                    ) : isCurrentPlan ? (
                      <span className="flex items-center justify-center gap-1.5">
                        <RefreshCw className="w-3.5 h-3.5" /> Gia hạn thêm 1 tháng
                      </span>
                    ) : kind === "upgrade" ? (
                      <span className="flex items-center justify-center gap-1.5">
                        <ArrowUpCircle className="w-3.5 h-3.5" /> Nâng cấp ngay
                      </span>
                    ) : (
                      "Mua gói 1 tháng"
                    )}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Checkout Modal ────────────────────────────────────────────────── */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={
          actionKind === "upgrade"
            ? "Nâng cấp gói Hội viên"
            : actionKind === "renew"
            ? "Gia hạn gói Hội viên"
            : "Mua gói Hội viên"
        }
        description={
          actionKind === "upgrade"
            ? "Thanh toán phần chênh lệch sau khi hoàn tiền theo ngày còn lại"
            : "Đăng ký gói hội viên để nhận voucher và quyền lợi độc quyền"
        }
      >
        {selectedPkg && (
          <div className="space-y-4">
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs sm:text-sm">
              {actionKind === "upgrade" && activeSub && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Gói hiện tại:</span>
                    <span className="font-semibold text-slate-700">
                      {activeSub.membershipPackage.name}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Nâng cấp lên:</span>
                    <span className="font-bold text-slate-900">
                      {selectedPkg.name}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Giá gói mới:</span>
                    <span className="font-semibold">
                      {formatCurrency(selectedPkg.monthlyPrice)}
                    </span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span className="flex items-center gap-1">
                      <Info className="w-3 h-3" /> Hoàn tiền ngày còn lại:
                    </span>
                    <span>- {formatCurrency(upgradeCredit)}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                    <span className="text-xs font-bold text-slate-900">
                      Chỉ trả thêm:
                    </span>
                    <span className="text-lg font-bold text-amber-600">
                      {formatCurrency(amountDue)}
                    </span>
                  </div>
                </>
              )}

              {(actionKind === "buy" || actionKind === "renew") && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-500">
                      {actionKind === "renew" ? "Gia hạn gói:" : "Gói đăng ký:"}
                    </span>
                    <span className="font-bold text-slate-900">
                      {selectedPkg.name}
                    </span>
                  </div>
                  {actionKind === "renew" && activeEndAt && (
                    <div className="flex justify-between text-xs text-slate-500">
                      <span>Bắt đầu sau khi gói hiện tại hết hạn</span>
                      <span>
                        {new Date(activeEndAt).toLocaleDateString("vi-VN")}
                      </span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                    <span className="text-xs font-bold text-slate-900">
                      Tổng thanh toán:
                    </span>
                    <span className="text-lg font-bold text-[#e03c31]">
                      {formatCurrency(selectedPkg.monthlyPrice)}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Low-balance warning */}
            {wallet.mainBalance < amountDue && (
              <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>
                  Số dư ví ({formatCurrency(wallet.mainBalance)}) thấp hơn số
                  tiền cần trả. Vui lòng nạp thêm trước khi xác nhận.
                </span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setIsModalOpen(false)}
                disabled={isActioning}
              >
                Hủy
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirm}
                disabled={isActioning}
                className={`font-bold ${
                  actionKind === "upgrade"
                    ? "bg-amber-500 hover:bg-amber-600"
                    : actionKind === "renew"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-[#e03c31] hover:bg-[#c82b21]"
                }`}
              >
                {isActioning
                  ? "Đang xử lý..."
                  : actionKind === "upgrade"
                  ? "Xác nhận nâng cấp"
                  : actionKind === "renew"
                  ? "Xác nhận gia hạn"
                  : "Xác nhận mua gói"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Deposit Modal */}
      <DepositModal
        isOpen={showDepositModal}
        onClose={() => {
          setIsDepositModalOpen(false);
          setDepositLinkDismissed(true);
        }}
        defaultAmount={500000}
      />
    </div>
  );
}
