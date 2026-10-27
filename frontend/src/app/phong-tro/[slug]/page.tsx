"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  MapPin,
  Heart,
  Share2,
  AlertTriangle,
  ShieldCheck,
  Phone,
  MessageSquare,
  Calendar,
  CheckCircle2,
  Bed,
  Bath,
  Maximize2,
  Clock,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  AlertCircle,
  Eye,
  Check,
  Loader2,
  Search,
  Home,
  Settings,
  Video,
  Play,
  Zap,
} from "lucide-react";
import { useGetListingByIdQuery } from "@/store/api/listingApi";
import { useGetMyLeadsQuery, useCreateLeadMutation } from "@/store/api/leadApi";
import { useListings } from "@/context/ListingContext";
import { useSaved } from "@/context/SavedContext";
import { useAuth } from "@/context/AuthContext";
import { AMENITIES_LIST, VIP_TIER_CONFIG } from "@/lib/constants";
import { formatArea, formatCurrency, formatDeposit, formatPrice, timeAgo } from "@/lib/utils";
import { ContactLandlordModal } from "@/components/listing/ContactLandlordModal";
import { ReportModal } from "@/components/listing/ReportModal";
import { ListingCard } from "@/components/listing/ListingCard";
import { VerifiedBadge, VipBadge } from "@/components/common/Badge";
import { ZaloIcon } from "@/components/common/ZaloIcon";
import { VerifyPhoneModal } from "@/components/auth/VerifyPhoneModal";
import { Button } from "@/components/ui/Button";
import { MapPreviewSection } from "@/components/listing/MapPreviewSection";
import { toast } from "sonner";

export default function ListingDetailPage() {
  const params = useParams();
  const slug = params?.slug as string;
  const { getListingBySlug, listings } = useListings();
  const { isSaved, toggleSave, addToHistory } = useSaved();
  const { user, isAuthenticated, isPhoneVerified, openAuthModal } = useAuth();

  // Try fetching from API (slug is the listing UUID)
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
  const { data: apiListing, isLoading: apiLoading, error: apiError } = useGetListingByIdQuery(
    slug,
    { skip: !isUUID },
  );

  // Fallback: try local context (for user-created listings during session)
  const contextListing = getListingBySlug(slug);

  // Use API data if available, otherwise fallback to context
  const listing = apiListing || contextListing;

  const isOwner = Boolean(
    user && listing?.landlord && (
      user.id === listing.landlord.id ||
      (user.phoneNumber && listing.landlord.phoneNumber && user.phoneNumber === listing.landlord.phoneNumber)
    )
  );

  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [mediaMode, setMediaMode] = useState<"PHOTO" | "VIDEO">("PHOTO");
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [contactModalTab, setContactModalTab] = useState<"PHONE" | "APPOINTMENT" | "ZALO">("PHONE");
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isPhoneRevealed, setIsPhoneRevealed] = useState(false);
  const [isVerifyPhoneModalOpen, setIsVerifyPhoneModalOpen] = useState(false);
  const [pendingContactAction, setPendingContactAction] = useState<"ZALO" | "PHONE" | "APPOINTMENT" | null>(null);

  const [createLead] = useCreateLeadMutation();

  const { data: myLeads } = useGetMyLeadsQuery(
    { scope: "renter" },
    { skip: !user || isOwner }
  );
  const myLeadForThisRoom = myLeads?.find(
    (l) => l.listingId === listing?.id && (!l.userId || l.userId === user?.id)
  );
  const isAppointmentPast = Boolean(
    myLeadForThisRoom?.appointmentScheduledAt &&
    new Date(myLeadForThisRoom.appointmentScheduledAt).getTime() < Date.now()
  );

  const isRentedAppt = Boolean(
    myLeadForThisRoom &&
    myLeadForThisRoom.status === "RENTED"
  );

  // Helper: background lead tracking when user reaches out
  const trackInterest = (actionNote: string) => {
    if (!isAuthenticated || !listing || isOwner) return;
    createLead({
      listingId: listing.id,
      label: user?.fullName || "Khách quan tâm",
      note: actionNote,
    })
      .unwrap()
      .catch(() => {
        // Quiet background tracking - do not interrupt user experience
      });
  };

  // Handlers for contacting landlord with strict Phone Verification guard
  const handleChatZalo = () => {
    if (!isAuthenticated) {
      toast.info("Vui lòng đăng nhập tài khoản để chat Zalo với chủ bài đăng!");
      openAuthModal("LOGIN");
      return;
    }
    if (!isPhoneVerified) {
      setPendingContactAction("ZALO");
      setIsVerifyPhoneModalOpen(true);
      return;
    }
    const rawZalo = listing?.landlord?.zaloNumber || listing?.landlord?.phoneNumber;
    if (rawZalo) {
      const cleanZalo = rawZalo.replace(/\D/g, "");
      window.open(`https://zalo.me/${cleanZalo}`, "_blank");
      trackInterest("Khách bấm Chat qua Zalo từ trang chi tiết");
    }
  };

  const handleRevealPhone = () => {
    if (!isAuthenticated) {
      toast.info("Vui lòng đăng nhập tài khoản để xem số điện thoại chủ bài đăng!");
      openAuthModal("LOGIN");
      return;
    }
    if (!isPhoneVerified) {
      setPendingContactAction("PHONE");
      setIsVerifyPhoneModalOpen(true);
      return;
    }
    setIsPhoneRevealed(true);
    setContactModalTab("PHONE");
    setIsContactModalOpen(true);
    trackInterest("Khách bấm Xem số điện thoại từ trang chi tiết");
  };

  const handleOpenAppointment = () => {
    if (!isAuthenticated) {
      toast.info("Vui lòng đăng nhập tài khoản để đặt lịch hẹn xem phòng!");
      openAuthModal("LOGIN");
      return;
    }
    if (!isPhoneVerified) {
      setPendingContactAction("APPOINTMENT");
      setIsVerifyPhoneModalOpen(true);
      return;
    }
    setContactModalTab("APPOINTMENT");
    setIsContactModalOpen(true);
  };

  const handleVerificationSuccess = () => {
    setIsVerifyPhoneModalOpen(false);
    if (pendingContactAction === "ZALO") {
      const rawZalo = listing?.landlord?.zaloNumber || listing?.landlord?.phoneNumber;
      if (rawZalo) {
        const cleanZalo = rawZalo.replace(/\D/g, "");
        window.open(`https://zalo.me/${cleanZalo}`, "_blank");
        trackInterest("Khách bấm Chat qua Zalo từ trang chi tiết");
      }
    } else if (pendingContactAction === "PHONE") {
      setIsPhoneRevealed(true);
      setContactModalTab("PHONE");
      setIsContactModalOpen(true);
      trackInterest("Khách bấm Xem số điện thoại từ trang chi tiết");
    } else if (pendingContactAction === "APPOINTMENT") {
      setContactModalTab("APPOINTMENT");
      setIsContactModalOpen(true);
    }
    setPendingContactAction(null);
  };

  const isConfirmedAppt = Boolean(
    myLeadForThisRoom &&
    !isRentedAppt &&
    !isAppointmentPast &&
    (myLeadForThisRoom.status === "APPOINTMENT" ||
      myLeadForThisRoom.appointmentStatus === "CONFIRMED") &&
    myLeadForThisRoom.status !== "REJECTED"
  );
  const isPendingAppt = Boolean(
    myLeadForThisRoom &&
    !isRentedAppt &&
    !isConfirmedAppt &&
    !isAppointmentPast &&
    (myLeadForThisRoom.appointmentStatus === "PENDING_CONFIRM" ||
      Boolean(myLeadForThisRoom.appointmentTime)) &&
    myLeadForThisRoom.status !== "REJECTED"
  );

  useEffect(() => {
    if (listing) {
      addToHistory(listing);
    }
  }, [listing]);

  // Loading state for API fetches
  if (isUUID && apiLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#e03c31]" />
          <p className="text-sm text-slate-500">Đang tải thông tin phòng trọ...</p>
        </div>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="flex flex-col items-center justify-center text-center">
          <div className="w-20 h-20 rounded-full bg-slate-100 flex items-center justify-center mb-5">
            <Search className="w-9 h-9 text-slate-400" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Không tìm thấy tin đăng</h2>
          <p className="text-sm text-slate-500 mb-6 max-w-lg">
            Tin đăng này có thể đã bị xóa, hết hạn hoặc đường dẫn không chính xác.
          </p>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#e03c31] hover:bg-[#c82b21] text-white text-sm font-bold transition-colors shadow-xs"
            >
              <Home className="w-4 h-4" />
              Về trang chủ
            </Link>
            <Link
              href="/phong-tro"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors"
            >
              Tìm phòng trọ
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const saved = isSaved(listing.id);

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: listing.title,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Đã sao chép liên kết phòng trọ vào bộ nhớ tạm!");
    }
  };

  const handleToggleSave = () => {
    toggleSave(listing.id);
  };

  const relatedListings = listings
    .filter((item) => item.id !== listing.id && item.location.province === listing.location.province)
    .slice(0, 4);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Breadcrumbs */}
      <div className="flex items-center gap-2 text-xs text-slate-500 mb-4 overflow-x-auto pb-1">
        <Link href="/" className="hover:text-[#e03c31]">Trang chủ</Link>
        <span>/</span>
        <Link href="/phong-tro" className="hover:text-[#e03c31]">Cho thuê</Link>
        <span>/</span>
        <Link href={`/phong-tro?province=${encodeURIComponent(listing.location.province)}`} className="hover:text-[#e03c31]">
          {listing.location.province}
        </Link>
        <span>/</span>
        <Link href={`/phong-tro?province=${encodeURIComponent(listing.location.province)}&district=${encodeURIComponent(listing.location.district)}`} className="hover:text-[#e03c31]">
          {listing.location.district}
        </Link>
        <span>/</span>
        <span className="text-slate-900 font-bold truncate max-w-xs">{listing.title}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        {/* Main Content (2 Cols) */}
        <div className="lg:col-span-2 space-y-5 sm:space-y-6">
          {/* Photo & Video Gallery */}
          <div className="bg-slate-950 rounded-xl overflow-hidden shadow-xs border border-slate-200">
            {/* Top Switcher Bar (Only if video exists) */}
            {listing.videoUrl && (
              <div className="bg-slate-900 border-b border-slate-800 px-3.5 py-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMediaMode("PHOTO")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                      mediaMode === "PHOTO"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-300 hover:text-white hover:bg-slate-800"
                    }`}
                  >
                    <span>📷 Hình ảnh ({listing.images.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaMode("VIDEO")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                      mediaMode === "VIDEO"
                        ? "bg-rose-600 text-white shadow-sm"
                        : "text-rose-400 hover:text-rose-300 hover:bg-rose-950/40"
                    }`}
                  >
                    <Video className="w-3.5 h-3.5 fill-current" />
                    <span>Video thực tế</span>
                    <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping inline-block" />
                  </button>
                </div>
                <span className="text-[11px] text-slate-400 hidden sm:inline">
                  Quay trực tiếp phòng trọ
                </span>
              </div>
            )}

            {/* Main Stage Media (Video Player or Photo) */}
            {mediaMode === "VIDEO" && listing.videoUrl ? (
              <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full bg-black flex items-center justify-center">
                <video
                  src={listing.videoUrl}
                  poster={listing.videoThumbnail || undefined}
                  controls
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full bg-slate-900 flex items-center justify-center">
                <Image
                  src={listing.images[activePhotoIdx] || "/images/room-fallback.svg"}
                  alt={listing.title}
                  fill
                  priority
                  className="object-contain"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = "/images/room-fallback.svg";
                  }}
                />

                {/* Navigation arrows */}
                {listing.images.length > 1 && (
                  <>
                    <button
                      onClick={() => setActivePhotoIdx((prev) => (prev > 0 ? prev - 1 : listing.images.length - 1))}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer z-10"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => setActivePhotoIdx((prev) => (prev < listing.images.length - 1 ? prev + 1 : 0))}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer z-10"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}

                {/* Photo Index Counter */}
                <div className="absolute bottom-3 right-3 bg-black/70 text-white text-xs font-semibold px-2.5 py-0.5 rounded-md z-10">
                  {activePhotoIdx + 1} / {listing.images.length}
                </div>
              </div>
            )}

            {/* Thumbnail Strip */}
            {(listing.images.length > 1 || listing.videoUrl) && (
              <div className="p-2.5 bg-slate-900 flex items-center gap-2 overflow-x-auto">
                {/* Video Thumbnail Button */}
                {listing.videoUrl && (
                  <button
                    type="button"
                    onClick={() => setMediaMode("VIDEO")}
                    className={`relative w-16 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer group ${
                      mediaMode === "VIDEO"
                        ? "border-rose-500 ring-2 ring-rose-400/50"
                        : "border-transparent opacity-80 hover:opacity-100"
                    }`}
                  >
                    <Image
                      src={listing.videoThumbnail || listing.images[0] || "/images/room-fallback.svg"}
                      alt="Thumbnail Video"
                      fill
                      className="object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = "/images/room-fallback.svg";
                      }}
                    />
                    <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center">
                      <div className="w-5 h-5 rounded-full bg-rose-600 flex items-center justify-center text-white shadow-xs">
                        <Play className="w-2.5 h-2.5 fill-white ml-0.5" />
                      </div>
                      <span className="text-[9px] font-bold text-white mt-0.5">Video</span>
                    </div>
                  </button>
                )}

                {/* Photo Thumbnails */}
                {listing.images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setMediaMode("PHOTO");
                      setActivePhotoIdx(idx);
                    }}
                    className={`relative w-16 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                      mediaMode === "PHOTO" && activePhotoIdx === idx
                        ? "border-[#e03c31]"
                        : "border-transparent opacity-60 hover:opacity-100"
                    }`}
                  >
                    <Image
                      src={img}
                      alt={`Thumbnail ${idx + 1}`}
                      fill
                      className="object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = "/images/room-fallback.svg";
                      }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Title & Key Information */}
          <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                {listing.isVerified && <VerifiedBadge size="sm" />}
                {listing.vipTier && listing.vipTier !== "NORMAL" && (
                  <VipBadge tier={listing.vipTier} size="sm" />
                )}
                {listing.videoUrl && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                    <Video className="w-3.5 h-3.5 text-rose-600 fill-rose-600" />
                    Có Video thực tế
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight leading-snug break-words overflow-hidden" style={{ overflowWrap: 'anywhere' }}>
                {listing.title}
              </h1>

              <div className="flex items-center text-xs sm:text-sm text-slate-600 gap-1.5 mt-2">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                <span>{listing.location.fullAddress}</span>
              </div>
            </div>

            {/* Price, Area, Bedrooms & Action buttons strip */}
            <div className="flex flex-wrap items-center justify-between gap-4 py-4 border-y border-slate-100">
              <div className="flex items-center gap-6 sm:gap-8">
                <div>
                  <span className="text-xs text-slate-500 block">Khoảng giá</span>
                  <span className="text-xl sm:text-2xl font-bold text-[#e03c31]">
                    {formatPrice(listing.price.monthly)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Diện tích</span>
                  <span className="text-base sm:text-lg font-bold text-slate-900">
                    {formatArea(listing.area)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Phòng ngủ</span>
                  <span className="text-base sm:text-lg font-bold text-slate-900">
                    {listing.bedroomsCount || 1} PN
                  </span>
                </div>
              </div>

              {/* Action Buttons: Share, Report, Wishlist */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleShare}
                  className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors"
                  title="Chia sẻ"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                {!isOwner && (
                  <button
                    onClick={() => setIsReportModalOpen(true)}
                    className="p-2 rounded-lg border border-slate-200 hover:bg-rose-50 hover:text-rose-600 text-slate-700 transition-colors"
                    title="Báo cáo tin đăng"
                  >
                    <AlertTriangle className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={handleToggleSave}
                  className={`p-2 rounded-lg border transition-colors ${saved ? "bg-red-50 border-red-200 text-[#e03c31]" : "border-slate-200 hover:bg-slate-50 text-slate-700"
                    }`}
                  title={saved ? "Bỏ lưu tin" : "Lưu tin"}
                >
                  <Heart className={`w-4 h-4 ${saved ? "fill-current" : ""}`} />
                </button>
              </div>
            </div>

            {/* Price Stability Indicator */}
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-slate-700">
                <span className="font-bold text-[#e03c31] bg-red-50 px-2 py-0.5 rounded border border-red-100">0%</span>
                <span>Giá tại khu vực này tương đối ổn định trong vòng 1 năm qua</span>
              </div>
              <button onClick={() => toast.info("Biểu đồ biến động giá theo quý chuẩn bị ra mắt.")} className="text-blue-600 font-semibold hover:underline cursor-pointer">
                Xem lịch sử giá →
              </button>
            </div>
          </div>

          {/* Detailed Description */}
          <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">Thông tin mô tả</h2>
            <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line space-y-2 break-words overflow-hidden" style={{ overflowWrap: 'anywhere' }}>
              {listing.description}
            </div>

            {/* Specific cost breakdown */}
            <div className="pt-4 border-t border-slate-100">
              <h3 className="font-bold text-xs uppercase tracking-wider text-slate-800 mb-3">Chi phí dịch vụ công khai:</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">Tiền điện:</span>
                  <strong className="text-slate-900">
                    {listing.price.electricity ? `${formatCurrency(listing.price.electricity)}/kWh` : "Bao trọn gói"}
                  </strong>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">Tiền nước:</span>
                  <strong className="text-slate-900">
                    {listing.price.water ? `${formatCurrency(listing.price.water)}/tháng` : "Bao trọn gói"}
                  </strong>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">Internet / Wifi:</span>
                  <strong className="text-slate-900">
                    {listing.price.internet ? `${formatCurrency(listing.price.internet)}/tháng` : "Miễn phí"}
                  </strong>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">Tiền cọc:</span>
                  <strong className="text-[#e03c31]">
                    {listing.price.deposit ? formatDeposit(listing.price.deposit) : "1 tháng tiền phòng"}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* Amenities & Facilities */}
          <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">Đặc điểm & Tiện ích phòng</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {listing.amenities.map((amenityName) => (
                <div
                  key={amenityName}
                  className="flex items-center gap-2 p-2.5 rounded-lg border text-xs bg-emerald-50/60 border-emerald-200 text-emerald-900 font-semibold"
                >
                  <div className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 bg-emerald-600 text-white">
                    <Check className="w-2.5 h-2.5" />
                  </div>
                  <span>{amenityName}</span>
                </div>
              ))}
              {listing.amenities.length === 0 && (
                <p className="text-xs text-slate-400 col-span-full">Chưa có thông tin tiện ích.</p>
              )}
            </div>
          </div>

          {/* Map Preview on Detail Page — Góp ý cô giáo: So sánh vị trí user vs phòng trọ */}
          <MapPreviewSection listing={listing} />
        </div>

        {/* Sidebar Landlord Info */}
        <div className="space-y-5 sm:space-y-6">
          <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs sticky top-20 space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-12 h-12 rounded-full overflow-hidden relative bg-slate-100 border border-slate-200 shrink-0">
                <Image
                  src={listing.landlord.avatar || "/images/avatar-fallback.svg"}
                  alt={listing.landlord.name}
                  fill
                  className="object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = "/images/avatar-fallback.svg";
                  }}
                />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-base text-slate-900 truncate">
                  {listing.landlord.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Xem thêm {listing.landlord.activeListingsCount || 11} tin khác
                </p>
              </div>
            </div>

            {/* Action Contact Buttons for Renters OR Owner Management Panel */}
            {isOwner ? (
              <div className="space-y-2.5">
                <div className="py-2 px-3 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-center gap-2 text-xs font-bold text-slate-800">
                  <ShieldCheck className="w-4 h-4 text-slate-700 shrink-0" />
                  <span>Tin đăng của bạn</span>
                </div>

                <Link
                  href="/quan-ly/tin-dang"
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm shadow-xs transition-colors"
                >
                  <Settings className="w-4 h-4" />
                  <span>Quản lý tin đăng</span>
                </Link>

                <Link
                  href="/quan-ly/khach-hang"
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#e03c31] hover:bg-[#c93228] text-white font-bold text-sm shadow-xs transition-colors"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Xem khách hẹn (CRM)</span>
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {/* Chat via Zalo button */}
                <button
                  type="button"
                  onClick={handleChatZalo}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-blue-200 hover:border-blue-400 bg-blue-50/40 hover:bg-blue-50/70 text-slate-800 font-bold text-sm transition-colors shadow-xs cursor-pointer"
                >
                  <ZaloIcon className="w-5 h-5" />
                  <span>Chat qua Zalo</span>
                </button>

                {/* Reveal Phone Number Teal Button */}
                <button
                  type="button"
                  onClick={handleRevealPhone}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#00897b] hover:bg-[#00796b] text-white font-bold text-sm shadow-xs transition-colors cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                  <span>
                    {isPhoneRevealed && isAuthenticated && isPhoneVerified
                      ? listing.landlord.phoneNumber
                      : `${listing.landlord.phoneNumber.slice(0, 4)} ${listing.landlord.phoneNumber.slice(4, 7)} *** · Hiện số`}
                  </span>
                </button>

                {/* Book appointment button or Active appointment card */}
                {isRentedAppt ? (
                  <button
                    onClick={() => {
                      setContactModalTab("APPOINTMENT");
                      setIsContactModalOpen(true);
                    }}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold hover:bg-emerald-100/80 transition-colors cursor-pointer shadow-2xs"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Bạn đã chốt thuê phòng này</span>
                  </button>
                ) : isConfirmedAppt ? (
                  <button
                    onClick={() => {
                      setContactModalTab("APPOINTMENT");
                      setIsContactModalOpen(true);
                    }}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold hover:bg-emerald-100/80 transition-colors cursor-pointer shadow-2xs"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Đã hẹn xem phòng: {myLeadForThisRoom?.appointmentTime}</span>
                  </button>
                ) : isPendingAppt ? (
                  <button
                    onClick={() => {
                      setContactModalTab("APPOINTMENT");
                      setIsContactModalOpen(true);
                    }}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold hover:bg-amber-100/80 transition-colors cursor-pointer shadow-2xs"
                  >
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Yêu cầu xem phòng: {myLeadForThisRoom?.appointmentTime}</span>
                  </button>
                ) : (
                  <Button
                    variant="outline"
                    size="md"
                    onClick={handleOpenAppointment}
                    className="w-full text-xs font-semibold border-slate-300 py-2 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5 mr-1 text-[#e03c31]" />
                    {myLeadForThisRoom && isAppointmentPast
                      ? "Hẹn lại lịch xem phòng"
                      : "Đặt lịch hẹn xem phòng"}
                  </Button>
                )}
              </div>
            )}

            {/* Pro broker promotion badge */}
            <div className="p-3 bg-teal-50/70 rounded-lg border border-teal-100 text-teal-900 text-xs flex items-center justify-between">
              <span>X2 hiệu quả hiển thị cùng tài khoản Môi giới chuyên nghiệp.</span>
              <Link href="/bang-gia" className="font-bold text-teal-700 hover:underline shrink-0 ml-2">
                Đăng ký →
              </Link>
            </div>

            {/* Warning Box */}
            <div className="p-3.5 bg-rose-50/60 rounded-lg border border-rose-200 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-rose-700">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Cảnh báo an toàn người thuê:</span>
              </div>
              <p className="text-slate-600 leading-relaxed text-[11px]">
                Không nên đặt cọc, giao dịch trước khi xem nhà và xác minh thông tin của người cho thuê.
              </p>
              <a href="#safe-tips" onClick={(e) => { e.preventDefault(); toast.info("Xem hướng dẫn thuê phòng an toàn"); }} className="text-[#e03c31] font-semibold block text-[11px] hover:underline">
                Tìm hiểu thêm &gt;
              </a>
            </div>

            {/* District quick counts */}
            <div className="pt-2">
              <h4 className="font-bold text-xs text-slate-800 mb-2">
                Cho thuê phòng trọ tại {listing.location.district}:
              </h4>
              <div className="space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between hover:text-[#e03c31] cursor-pointer">
                  <span>Phường 5</span>
                  <span className="text-slate-400 font-medium">(69 tin)</span>
                </div>
                <div className="flex justify-between hover:text-[#e03c31] cursor-pointer">
                  <span>Phường 14</span>
                  <span className="text-slate-400 font-medium">(57 tin)</span>
                </div>
                <div className="flex justify-between hover:text-[#e03c31] cursor-pointer">
                  <span>Phường 6</span>
                  <span className="text-slate-400 font-medium">(45 tin)</span>
                </div>
                <div className="flex justify-between hover:text-[#e03c31] cursor-pointer">
                  <span>Phường 12</span>
                  <span className="text-slate-400 font-medium">(44 tin)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Related Listings Section */}
      {relatedListings.length > 0 && (
        <div className="mt-14 pt-8 border-t border-slate-200">
          <h2 className="text-lg font-bold text-slate-900 tracking-tight mb-5">
            Phòng trọ tương tự tại {listing.location.province}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {relatedListings.map((rel) => (
              <ListingCard key={rel.id} listing={rel} layout="grid" />
            ))}
          </div>
        </div>
      )}

      {/* Modals */}
      <ContactLandlordModal
        isOpen={isContactModalOpen}
        onClose={() => setIsContactModalOpen(false)}
        landlord={listing.landlord}
        listingTitle={listing.title}
        listingId={listing.id}
        initialTab={contactModalTab}
      />

      <ReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        listingId={listing.id}
        listingTitle={listing.title}
        posterId={listing.landlord?.id}
      />

      {/* In-place Phone Verification Modal */}
      <VerifyPhoneModal
        isOpen={isVerifyPhoneModalOpen}
        onClose={() => {
          setIsVerifyPhoneModalOpen(false);
          setPendingContactAction(null);
        }}
        onSuccess={handleVerificationSuccess}
        actionType={pendingContactAction || undefined}
      />
    </div>
  );
}

