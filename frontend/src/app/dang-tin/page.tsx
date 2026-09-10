"use client";

import React, { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  MapPin,
  Camera,
  Check,
  DollarSign,
  Layers,
  Video,
  ArrowRight,
  ArrowLeft,
  Crown,
  Gem,
  CheckCircle2,
  FileText,
  Ticket
} from "lucide-react";
import { useListings } from "@/context/ListingContext";
import { useAuth } from "@/context/AuthContext";
import { RoomCategory, VIPTier } from "@/types/listing";
import { AMENITIES_LIST, CATEGORIES_CONFIG, PROVINCES, VIP_TIER_CONFIG } from "@/lib/constants";
import { formatCurrency, formatPrice } from "@/lib/utils";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { AITitleDescModal } from "@/components/ai/AITitleDescModal";
import { VoucherModal, VoucherItem } from "@/components/common/VoucherModal";
import { toast } from "sonner";
import confetti from "canvas-confetti";

export default function PostListingPage() {
  const router = useRouter();
  const { addListing } = useListings();
  const { user } = useAuth();

  const [step, setStep] = useState(1);
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);
  const [appliedVoucher, setAppliedVoucher] = useState<VoucherItem | null>(null);

  // Form State
  const [category, setCategory] = useState<RoomCategory>("PHONG_TRO");
  const [province, setProvince] = useState("TP. Hồ Chí Minh");
  const [district, setDistrict] = useState("Quận Tân Phú");
  const [ward, setWard] = useState("Phường Tây Thạnh");
  const [street, setStreet] = useState("Số 140 Lê Trọng Tấn");

  const [title, setTitle] = useState("Cho thuê nhà trọ 2PN, 2WC, 30m2 tại Lê Trọng Tấn, Phú Trung, giá thỏa thuận");
  const [description, setDescription] = useState(`Nơi này là căn nhà trọ 2 tầng, nằm ngay tại Số 140, đường Lê Trọng Tấn, phường Tân Phú, Hồ Chí Minh.
+ 2 phòng ngủ riêng biệt, 2 WC khép kín
+ Gác lửng đúc kiên cố, hướng cửa Đông Bắc
+ Đầy đủ điều hòa, tủ lạnh, giường đệm, bàn ghế
+ Khu vực an ninh, giờ giấc tự do, gần ĐH Công Thương TP.HCM.`);

  const [monthlyPrice, setMonthlyPrice] = useState(3500000);
  const [deposit, setDeposit] = useState(3500000);
  const [electricity, setElectricity] = useState(3500);
  const [water, setWater] = useState(80000);
  const [internet, setInternet] = useState(80000);
  const [area, setArea] = useState(30);
  const [bedrooms, setBedrooms] = useState(2);
  const [bathrooms, setBathrooms] = useState(2);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(["gac-lung", "dieu-hoa", "tu-lanh", "wc-rieng"]);

  const [images, setImages] = useState<string[]>([
    "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1000&q=80",
    "https://images.unsplash.com/photo-1540518614846-7ede433c4550?auto=format&fit=crop&w=1000&q=80",
    "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=1000&q=80",
  ]);

  const [vipTier, setVipTier] = useState<VIPTier>("VIP_GOLD");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const currentProv = PROVINCES.find((p) => p.name === province);
  const districts = currentProv ? currentProv.districts : [];

  const handleAmenityToggle = (id: string) => {
    if (selectedAmenities.includes(id)) {
      setSelectedAmenities(selectedAmenities.filter((a) => a !== id));
    } else {
      setSelectedAmenities([...selectedAmenities, id]);
    }
  };

  const handleAIApply = (aiTitle: string, aiDesc: string) => {
    setTitle(aiTitle);
    setDescription(aiDesc);
    toast.success("Đã áp dụng tiêu đề & mô tả được tạo bởi AI Trọ Mate!");
  };

  const handleCompletePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !monthlyPrice || !area) {
      toast.error("Vui lòng điền đầy đủ tiêu đề, giá thuê và diện tích!");
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      const fullAddress = `${street}, ${ward}, ${district}, ${province}`;
      const newListing = addListing({
        title,
        description,
        category,
        price: {
          monthly: monthlyPrice,
          deposit,
          electricity,
          water,
          internet,
          serviceFee: 50000,
        },
        area,
        bedroomsCount: bedrooms,
        bathroomsCount: bathrooms,
        images,
        location: {
          province,
          district,
          ward,
          street,
          fullAddress,
          coordinates: { lat: 10.8062, lng: 106.6318 },
        },
        amenities: selectedAmenities,
        vipTier,
        isVerified: true,
        isDirectOwner: true,
        status: "ACTIVE",
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        landlord: {
          id: user?.id || "landlord-02",
          name: user?.fullName || "Trần Phong",
          avatar: user?.avatarUrl || undefined,
          phoneNumber: user?.phoneNumber || "0336329220",
          isVerified: true,
          activeListingsCount: 9,
          responseRate: 100,
        },
      });

      setIsSubmitting(false);
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.5 } });
      toast.success("Đăng tin phòng trọ thành công! Tin đã được hiển thị trên hệ thống.");
      router.push("/quan-ly/tin-dang");
    }, 800);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
      {/* Wizard Steps indicator */}
      <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between overflow-x-auto text-xs font-semibold">
        {[
          { step: 1, title: "1. Vị trí & Loại phòng" },
          { step: 2, title: "2. Tiêu đề & Mô tả AI" },
          { step: 3, title: "3. Giá & Tiện ích" },
          { step: 4, title: "4. Hình ảnh & VIP" },
        ].map((item) => (
          <button
            key={item.step}
            type="button"
            onClick={() => setStep(item.step)}
            className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${step === item.step
                ? "bg-[#e03c31] text-white"
                : step > item.step
                  ? "text-emerald-700 bg-emerald-50 font-bold"
                  : "text-slate-500 hover:text-slate-900"
              }`}
          >
            {step > item.step && <Check className="w-3.5 h-3.5" />}
            <span>{item.title}</span>
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl p-5 sm:p-8 border border-slate-200 shadow-xs space-y-6">
        {/* Step 1: Location & Category */}
        {step === 1 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">Thông tin Vị trí & Loại hình</h2>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">Loại hình phòng trọ:</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {CATEGORIES_CONFIG.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`p-3 rounded-lg border text-xs font-semibold text-left transition-colors cursor-pointer ${category === cat.id
                        ? "border-[#e03c31] bg-red-50 text-[#e03c31]"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tỉnh / Thành phố:</label>
                <CustomDropdown
                  value={province}
                  options={PROVINCES.map((p) => ({ label: p.name, value: p.name }))}
                  onChange={(val) => {
                    setProvince(val);
                    setDistrict(PROVINCES.find((p) => p.name === val)?.districts[0] || "");
                  }}
                  variant="filter-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Quận / Huyện:</label>
                <CustomDropdown
                  value={district}
                  options={districts.map((d) => ({ label: d, value: d }))}
                  onChange={(val) => setDistrict(val)}
                  variant="filter-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phường / Xã:</label>
                <input
                  type="text"
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  className="w-full text-xs font-medium px-3 py-2 bg-slate-50 rounded-lg border border-slate-300 focus:border-[#e03c31] focus:bg-white outline-none"
                />
              </div>
            </div>

            <Input
              label="Địa chỉ chi tiết & Tên đường:"
              placeholder="VD: Số 140 Lê Trọng Tấn"
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              required
            />

            {/* Simulated Map Verification Box */}
            <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
              <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Đã ghim vị trí chuẩn xác trên bản đồ Trọ Mate</span>
              </div>
              <div className="w-full h-40 rounded-lg relative overflow-hidden bg-slate-200 border border-slate-300">
                <Image
                  src="https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=1000&q=80"
                  alt="Pin location"
                  fill
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-black/10 flex items-center justify-center">
                  <div className="bg-[#e03c31] text-white p-2 rounded-full shadow-md flex items-center gap-1 text-xs font-bold">
                    <MapPin className="w-4 h-4" />
                    <span>{street || "Vị trí phòng"}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-100">
              <Button variant="primary" size="md" onClick={() => setStep(2)} className="bg-[#e03c31] font-bold">
                Tiếp tục: Viết nội dung bài đăng <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 2: Title, Description & AI Writer */}
        {step === 2 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">Nội dung tiêu đề & mô tả</h2>
                <p className="text-xs text-slate-500">
                  Bạn còn <strong className="text-slate-800 font-bold">100 lượt</strong> sử dụng AI viết bài miễn phí
                </p>
              </div>

              {/* AI Writer Trigger Button */}
              <Button
                type="button"
                onClick={() => setIsAIModalOpen(true)}
                variant="outline"
                size="sm"
                className="border-purple-300 text-purple-700 bg-purple-50/70 hover:bg-purple-100 font-bold text-xs"
              >
                <Sparkles className="w-3.5 h-3.5 mr-1 text-purple-600" />
                <span>Tạo nhanh với AI Trọ Mate</span>
              </Button>
            </div>

            <Input
              label="Tiêu đề bài đăng *"
              placeholder="Mô tả ngắn gọn về loại hình, diện tích, địa chỉ (Tối thiểu 30 ký tự)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Mô tả chi tiết phòng trọ *
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={8}
                className="w-full text-xs sm:text-sm p-3.5 bg-white rounded-lg border border-slate-300 focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 outline-none leading-relaxed"
                placeholder="Mô tả chi tiết vị trí, tiện ích, nội thất, giá cả và điều kiện thuê..."
                required
              />
              <p className="text-[11px] text-slate-400 mt-1">Tối thiểu 30 ký tự, tối đa 3000 ký tự</p>
            </div>

            <div className="flex justify-between pt-4 border-t border-slate-100">
              <Button variant="secondary" size="md" onClick={() => setStep(1)}>
                <ArrowLeft className="w-4 h-4 mr-1" /> Quay lại
              </Button>
              <Button variant="primary" size="md" onClick={() => setStep(3)} className="bg-[#e03c31] font-bold">
                Tiếp tục: Giá & Tiện ích <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Pricing & Amenities */}
        {step === 3 && (
          <div className="space-y-5 animate-in fade-in duration-150">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">Chi phí & Tiện ích phòng</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                label="Giá thuê hàng tháng (VNĐ/tháng) *"
                type="number"
                value={monthlyPrice}
                onChange={(e) => setMonthlyPrice(Number(e.target.value))}
                required
              />
              <Input
                label="Tiền đặt cọc (VNĐ)"
                type="number"
                value={deposit}
                onChange={(e) => setDeposit(Number(e.target.value))}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                label="Diện tích (m²) *"
                type="number"
                value={area}
                onChange={(e) => setArea(Number(e.target.value))}
                required
              />
              <Input
                label="Số phòng ngủ"
                type="number"
                value={bedrooms}
                onChange={(e) => setBedrooms(Number(e.target.value))}
              />
              <Input
                label="Số phòng tắm / WC"
                type="number"
                value={bathrooms}
                onChange={(e) => setBathrooms(Number(e.target.value))}
              />
            </div>

            {/* Specific Service Fees */}
            <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 space-y-3">
              <h3 className="font-bold text-xs text-slate-800">Biểu phí điện, nước & dịch vụ:</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  label="Tiền điện (VNĐ/kWh)"
                  type="number"
                  value={electricity}
                  onChange={(e) => setElectricity(Number(e.target.value))}
                />
                <Input
                  label="Tiền nước (VNĐ/tháng)"
                  type="number"
                  value={water}
                  onChange={(e) => setWater(Number(e.target.value))}
                />
                <Input
                  label="Internet (VNĐ/tháng)"
                  type="number"
                  value={internet}
                  onChange={(e) => setInternet(Number(e.target.value))}
                />
              </div>
            </div>

            {/* Amenities Multi-select */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">Tiện ích có sẵn:</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {AMENITIES_LIST.map((a) => {
                  const isChecked = selectedAmenities.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => handleAmenityToggle(a.id)}
                      className={`p-2.5 rounded-lg border text-xs font-medium text-left flex items-center justify-between transition-colors cursor-pointer ${isChecked
                          ? "border-[#e03c31] bg-red-50 text-[#e03c31] font-bold"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                    >
                      <span>{a.name}</span>
                      {isChecked && <Check className="w-3.5 h-3.5 ml-1 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-between pt-4 border-t border-slate-100">
              <Button variant="secondary" size="md" onClick={() => setStep(2)}>
                <ArrowLeft className="w-4 h-4 mr-1" /> Quay lại
              </Button>
              <Button variant="primary" size="md" onClick={() => setStep(4)} className="bg-[#e03c31] font-bold">
                Tiếp tục: Hình ảnh & Gói VIP <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 4: Photos & VIP selection */}
        {step === 4 && (
          <form onSubmit={handleCompletePost} className="space-y-6 animate-in fade-in duration-150">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">Hình ảnh thực tế & Gói tin</h2>

            {/* Photos Strip */}
            <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-emerald-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Đã tải lên {images.length} ảnh hợp lệ (Đạt tối thiểu 3 ảnh)
                </span>
                <span className="text-slate-500">Tối đa 24 ảnh</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {images.map((img, i) => (
                  <div key={i} className="relative aspect-video rounded-lg overflow-hidden border border-slate-300">
                    <Image src={img} alt={`Preview ${i + 1}`} fill className="object-cover" />
                    {i === 0 && (
                      <span className="absolute top-1 left-1 bg-[#e03c31] text-white text-[9px] font-bold px-1.5 py-0.2 rounded">
                        Ảnh đại diện
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* VIP Tier Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-2">Chọn gói hiển thị tin đăng:</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    tier: "VIP_DIAMOND" as VIPTier,
                    title: "VIP Kim Cương",
                    boost: "X30 lượt xem",
                    price: "Miễn phí (Áp voucher hội viên)",
                    badgeColor: "bg-[#e03c31] text-white",
                    icon: <Gem className="w-3.5 h-3.5 text-white" />,
                  },
                  {
                    tier: "VIP_GOLD" as VIPTier,
                    title: "VIP Vàng",
                    boost: "X15 lượt xem",
                    price: "Miễn phí (Áp voucher)",
                    badgeColor: "bg-amber-500 text-white",
                    icon: <Crown className="w-3.5 h-3.5 text-white" />,
                  },
                  {
                    tier: "NORMAL" as VIPTier,
                    title: "Tin Thường",
                    boost: "Chuẩn",
                    price: "Miễn phí",
                    badgeColor: "bg-slate-700 text-white",
                    icon: <FileText className="w-3.5 h-3.5 text-white" />,
                  },
                ].map((item) => (
                  <div
                    key={item.tier}
                    onClick={() => setVipTier(item.tier)}
                    className={`p-3.5 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between ${vipTier === item.tier
                        ? "border-[#e03c31] bg-red-50/40 ring-1 ring-red-200"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${item.badgeColor}`}>
                          {item.icon} {item.title}
                        </span>
                        <div
                          className={`w-4 h-4 rounded-full border flex items-center justify-center ${vipTier === item.tier ? "border-red-600 bg-red-600 text-white" : "border-slate-300"
                            }`}
                        >
                          {vipTier === item.tier && <Check className="w-3 h-3" />}
                        </div>
                      </div>
                      <p className="font-bold text-sm text-slate-900">{item.boost}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{item.price}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Voucher & Promo Code Selector */}
            <div className="p-4 rounded-xl border border-dashed border-red-200 bg-red-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-red-100 text-[#e03c31]">
                  <Ticket className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-xs sm:text-sm text-slate-900">
                    {appliedVoucher ? `Đã áp dụng: ${appliedVoucher.code}` : "Mã khuyến mãi & Voucher"}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {appliedVoucher
                      ? appliedVoucher.title
                      : "Áp dụng voucher giảm phí đăng tin hoặc gói VIP của bạn"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {appliedVoucher && (
                  <button
                    type="button"
                    onClick={() => setAppliedVoucher(null)}
                    className="text-xs text-slate-500 hover:text-slate-700 hover:underline cursor-pointer"
                  >
                    Bỏ chọn
                  </button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsVoucherModalOpen(true)}
                  className="border-[#e03c31] text-[#e03c31] hover:bg-red-50 text-xs font-bold shrink-0"
                >
                  {appliedVoucher ? "Đổi Voucher khác" : "Chọn Voucher"}
                </Button>
              </div>
            </div>

            <div className="flex justify-between pt-4 border-t border-slate-100">
              <Button variant="secondary" size="md" type="button" onClick={() => setStep(3)}>
                <ArrowLeft className="w-4 h-4 mr-1" /> Quay lại
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                className="bg-[#e03c31] hover:bg-[#c82b21] font-bold px-6 shadow-xs"
                isLoading={isSubmitting}
              >
                Hoàn tất & Đăng tin ngay
              </Button>
            </div>
          </form>
        )}
      </div>

      {/* Voucher Selector Modal */}
      <VoucherModal
        isOpen={isVoucherModalOpen}
        onClose={() => setIsVoucherModalOpen(false)}
        onSelectVoucher={(v) => setAppliedVoucher(v)}
        selectedVoucherCode={appliedVoucher?.code}
        filterType="LISTING"
      />

      {/* AI Description Generator Modal */}
      <AITitleDescModal
        isOpen={isAIModalOpen}
        onClose={() => setIsAIModalOpen(false)}
        initialData={{
          address: `${street}, ${ward}, ${district}`,
          area,
          bedrooms,
          bathrooms,
          price: formatPrice(monthlyPrice),
        }}
        onApply={handleAIApply}
      />
    </div>
  );
}

