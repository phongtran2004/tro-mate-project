"use client";

import React, { useState, useEffect } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Sparkles, Check, RefreshCw, Layers, Zap, Loader2, Info } from "lucide-react";
import { AI_SAMPLE_TEMPLATES, type ListingTemplateInput } from "@/data/aiData";
import { useGenerateListingContentMutation } from "@/store/api/aiApi";
import { toast } from "sonner";

export type ListingStyle = "professional" | "youthful";

interface AITitleDescModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData: {
    address: string;
    area?: number;
    bedrooms?: number;
    bathrooms?: number;
    price?: string;
    roomType?: string;
    amenities?: string[];
  };
  onApply: (title: string, description: string) => void;
}

/**
 * Giá trị giữ chỗ mà form đăng tin điền khi chủ trọ chưa nhập (địa chỉ trống, giá bằng 0).
 * Không coi đây là dữ liệu thật, nếu không AI sẽ viết "Khu vực trung tâm" hay "giá thỏa thuận" vào tin.
 */
const PLACEHOLDER_ADDRESSES = new Set(["khu vực trung tâm"]);
const PLACEHOLDER_PRICES = new Set(["thỏa thuận"]);

/** Chỉ giữ thông tin chủ trọ thực sự đã nhập; không tự điền giá trị mặc định. */
function toTemplateInput(data: AITitleDescModalProps["initialData"]): ListingTemplateInput {
  const address = data.address?.trim() ?? "";
  const price = data.price?.trim() ?? "";
  return {
    address: PLACEHOLDER_ADDRESSES.has(address.toLowerCase()) ? "" : address,
    area: data.area && data.area > 0 ? data.area : undefined,
    price: PLACEHOLDER_PRICES.has(price.toLowerCase()) ? undefined : price || undefined,
    roomType: data.roomType?.trim() || undefined,
    amenities: data.amenities?.filter(Boolean) ?? [],
  };
}

export function AITitleDescModal({ isOpen, onClose, initialData, onApply }: AITitleDescModalProps) {
  const [selectedStyle, setSelectedStyle] = useState<ListingStyle>("professional");
  const [isBatchLoading, setIsBatchLoading] = useState<boolean>(false);
  const [loadingStyles, setLoadingStyles] = useState<{ professional: boolean; youthful: boolean }>({
    professional: false,
    youthful: false,
  });
  const [generatedResults, setGeneratedResults] = useState<{
    professional?: { title: string; description: string };
    youthful?: { title: string; description: string };
  }>({});

  const [generateContent] = useGenerateListingContentMutation();

  const safeData = React.useMemo(() => toTemplateInput(initialData), [initialData]);

  // Thiếu địa chỉ hoặc giá thì không cho tạo: AI chỉ được viết từ thông tin chủ trọ đã nhập
  const missingFields = [!safeData.address && "địa chỉ", !safeData.price && "giá thuê"].filter(
    (field): field is string => Boolean(field),
  );
  const canGenerate = missingFields.length === 0;

  // Sinh cả 2 phong cách trong 1 request duy nhất (Batch Generation - Giảm 50% thời gian)
  const fetchBatchContent = React.useCallback(async () => {
    if (!safeData.address || !safeData.price) return;
    setIsBatchLoading(true);
    setLoadingStyles({ professional: true, youthful: true });
    try {
      const res = await generateContent({
        address: safeData.address,
        area: safeData.area,
        price: safeData.price,
        roomType: safeData.roomType,
        amenities: safeData.amenities,
        style: 'all',
      }).unwrap();

      const payload = (res as any)?.data?.data || (res as any)?.data || res;

      if (payload?.variations) {
        setGeneratedResults({
          professional: payload.variations.professional,
          youthful: payload.variations.youthful,
        });
      } else if (payload?.title) {
        setGeneratedResults((prev) => ({
          ...prev,
          professional: { title: payload.title, description: payload.description },
          youthful: AI_SAMPLE_TEMPLATES.youthful(safeData),
        }));
      }
    } catch {
      setGeneratedResults({
        professional: AI_SAMPLE_TEMPLATES.professional(safeData),
        youthful: AI_SAMPLE_TEMPLATES.youthful(safeData),
      });
    } finally {
      setIsBatchLoading(false);
      setLoadingStyles({ professional: false, youthful: false });
    }
  }, [generateContent, safeData]);

  // Tạo lại riêng 1 phong cách
  const fetchSingleStyle = React.useCallback(
    async (style: ListingStyle) => {
      if (!safeData.address || !safeData.price) return;
      setLoadingStyles((prev) => ({ ...prev, [style]: true }));
      try {
        const res = await generateContent({
          address: safeData.address,
          area: safeData.area,
          price: safeData.price,
          roomType: safeData.roomType,
          amenities: safeData.amenities,
          style,
        }).unwrap();

        const payload = (res as any)?.data?.data || (res as any)?.data || res;

        if (payload && payload.title) {
          setGeneratedResults((prev) => ({
            ...prev,
            [style]: {
              title: payload.title,
              description: payload.description,
            },
          }));
        }
      } catch {
        const fallback = AI_SAMPLE_TEMPLATES[style](safeData);
        setGeneratedResults((prev) => ({
          ...prev,
          [style]: fallback,
        }));
      } finally {
        setLoadingStyles((prev) => ({ ...prev, [style]: false }));
      }
    },
    [generateContent, safeData],
  );

  // Khi mở Modal: Gọi 1 request duy nhất sinh cả 2 phong cách
  useEffect(() => {
    if (isOpen && canGenerate) {
      if (!generatedResults.professional && !generatedResults.youthful) {
        fetchBatchContent();
      }
    }
  }, [isOpen, canGenerate, generatedResults.professional, generatedResults.youthful, fetchBatchContent]);

  const professionalResult =
    generatedResults.professional || AI_SAMPLE_TEMPLATES.professional(safeData);
  const youthfulResult =
    generatedResults.youthful || AI_SAMPLE_TEMPLATES.youthful(safeData);

  const currentResult = selectedStyle === "professional" ? professionalResult : youthfulResult;
  const isCurrentLoading = loadingStyles[selectedStyle];

  const handleApply = () => {
    if (!canGenerate) return;
    onApply(currentResult.title, currentResult.description);
    toast.success("Đã áp dụng tiêu đề & mô tả từ AI Trọ Mate!");
    onClose();
  };

  const handleRegenerate = () => {
    fetchSingleStyle(selectedStyle);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="2xl"
      title={
        <div className="flex items-center gap-2 text-slate-900">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-violet-600 via-indigo-600 to-amber-500 flex items-center justify-center text-white shadow-xs shrink-0">
            <Sparkles className="w-4 h-4 text-amber-200 fill-amber-200/50" />
          </div>
          <span>Tạo Tiêu đề & Mô tả với AI Trọ Mate</span>
        </div>
      }
      description="Trợ lý AI tự động phân tích tiện ích & vị trí phòng để viết bài chuẩn SEO thu hút khách thuê"
    >
      <div className="space-y-4">
        {!canGenerate && (
          <div className="flex items-start gap-2 p-3 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-900">
            <Info className="w-4 h-4 mt-0.5 shrink-0" />
            <p>
              Vui lòng nhập <strong>{missingFields.join(" và ")}</strong> ở các bước trước. AI chỉ viết từ thông tin bạn
              đã nhập để tin đăng đúng với thực tế.
            </p>
          </div>
        )}

        {/* Style Selection Options - 2 Phong cách chuẩn */}
        <div className={`space-y-3 ${canGenerate ? "" : "hidden"}`}>
          {/* Phong cách 1: Lịch sự & Chuyên nghiệp */}
          <div
            onClick={() => setSelectedStyle("professional")}
            className={`p-4 rounded-xl border transition-all cursor-pointer ${
              selectedStyle === "professional"
                ? "border-[#e03c31] bg-red-50/40 ring-2 ring-red-200/70 shadow-xs"
                : "border-slate-200 hover:border-slate-300 bg-white"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-800">
                <Layers className="w-3.5 h-3.5" /> Lịch sự & Chuyên nghiệp
              </span>
              <div
                className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                  selectedStyle === "professional"
                    ? "border-red-600 bg-red-600 text-white"
                    : "border-slate-300"
                }`}
              >
                {selectedStyle === "professional" && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
            </div>

            {loadingStyles.professional ? (
              <div className="py-4 space-y-2 animate-pulse">
                <div className="h-4 bg-slate-200 rounded w-3/4"></div>
                <div className="h-3 bg-slate-200 rounded w-full"></div>
                <div className="h-3 bg-slate-200 rounded w-5/6"></div>
              </div>
            ) : (
              <>
                <h4 className="font-bold text-xs text-slate-900 mb-1.5">{professionalResult.title}</h4>
                <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed whitespace-pre-line">
                  {professionalResult.description}
                </p>
              </>
            )}
          </div>

          {/* Phong cách 2: Trẻ trung & Hướng sinh viên */}
          <div
            onClick={() => setSelectedStyle("youthful")}
            className={`p-4 rounded-xl border transition-all cursor-pointer ${
              selectedStyle === "youthful"
                ? "border-[#e03c31] bg-red-50/40 ring-2 ring-red-200/70 shadow-xs"
                : "border-slate-200 hover:border-slate-300 bg-white"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-md bg-amber-100 text-amber-800">
                <Zap className="w-3.5 h-3.5" /> Trẻ trung & Hướng sinh viên
              </span>
              <div
                className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                  selectedStyle === "youthful"
                    ? "border-red-600 bg-red-600 text-white"
                    : "border-slate-300"
                }`}
              >
                {selectedStyle === "youthful" && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
            </div>

            {loadingStyles.youthful ? (
              <div className="py-4 space-y-2 animate-pulse">
                <div className="h-4 bg-slate-200 rounded w-3/4"></div>
                <div className="h-3 bg-slate-200 rounded w-full"></div>
                <div className="h-3 bg-slate-200 rounded w-5/6"></div>
              </div>
            ) : (
              <>
                <h4 className="font-bold text-xs text-slate-900 mb-1.5">{youthfulResult.title}</h4>
                <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed whitespace-pre-line">
                  {youthfulResult.description}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRegenerate}
            disabled={isCurrentLoading || !canGenerate}
            className="text-xs text-slate-600 hover:text-slate-900"
          >
            {isCurrentLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin text-[#e03c31]" />
                Đang viết bằng AI...
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Tạo lại phiên bản này bằng AI
              </>
            )}
          </Button>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onClose} className="text-xs">
              Hủy
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleApply}
              disabled={isCurrentLoading || !canGenerate}
              className="bg-[#e03c31] font-bold text-xs"
            >
              Áp dụng mẫu này
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
