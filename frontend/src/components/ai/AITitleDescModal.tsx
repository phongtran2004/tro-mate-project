"use client";

import React, { useState, useEffect } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Sparkles, Check, RefreshCw, Layers, Zap, Loader2, FileText } from "lucide-react";
import { AI_SAMPLE_TEMPLATES } from "@/data/aiData";
import { useGenerateListingContentMutation } from "@/store/api/aiApi";
import { toast } from "sonner";

export type ListingStyle = "professional" | "youthful" | "concise";

interface AITitleDescModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData: {
    address: string;
    area: number;
    bedrooms: number;
    bathrooms: number;
    price: string;
    roomType?: string;
    amenities?: string[];
  };
  onApply: (title: string, description: string) => void;
}

export function AITitleDescModal({ isOpen, onClose, initialData, onApply }: AITitleDescModalProps) {
  const [selectedStyle, setSelectedStyle] = useState<ListingStyle>("professional");
  const [generatedResults, setGeneratedResults] = useState<{
    professional?: { title: string; description: string };
    youthful?: { title: string; description: string };
    concise?: { title: string; description: string };
  }>({});

  const [generateContent, { isLoading: isGenerating }] = useGenerateListingContentMutation();

  const safeData = React.useMemo(() => ({
    address: initialData.address || "Khu vực trung tâm, TP. Hồ Chí Minh",
    area: initialData.area || 30,
    bedrooms: initialData.bedrooms || 1,
    bathrooms: initialData.bathrooms || 1,
    price: initialData.price || "3.5 triệu/tháng",
    roomType: initialData.roomType || "Phòng trọ",
    amenities: initialData.amenities || [],
  }), [initialData]);

  const fetchAIContent = React.useCallback(async (style: ListingStyle) => {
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
      // Fallback seamlessly to local template
      const fallback = AI_SAMPLE_TEMPLATES[style](safeData);
      setGeneratedResults((prev) => ({
        ...prev,
        [style]: fallback,
      }));
    }
  }, [generateContent, safeData]);

  // Fetch AI content when modal opens or style changes
  useEffect(() => {
    if (isOpen) {
      if (!generatedResults[selectedStyle]) {
        fetchAIContent(selectedStyle);
      }
    }
  }, [isOpen, selectedStyle, generatedResults, fetchAIContent]);

  // Fallbacks if not yet generated
  const professionalResult =
    generatedResults.professional || AI_SAMPLE_TEMPLATES.professional(safeData);
  const youthfulResult =
    generatedResults.youthful || AI_SAMPLE_TEMPLATES.youthful(safeData);
  const conciseResult =
    generatedResults.concise || AI_SAMPLE_TEMPLATES.concise(safeData);

  const currentResult =
    selectedStyle === "professional"
      ? professionalResult
      : selectedStyle === "youthful"
      ? youthfulResult
      : conciseResult;

  const handleApply = (title: string, description: string) => {
    onApply(title, description);
    toast.success("Đã áp dụng tiêu đề & mô tả từ AI Trọ Mate!");
    onClose();
  };

  const handleRegenerate = () => {
    fetchAIContent(selectedStyle);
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
      description="Trợ lý AI tự động viết nội dung hấp dẫn, chuẩn SEO thu hút người thuê thực tế"
    >
      <div className="space-y-4">
        {/* Style Selection Options */}
        <div className="space-y-3">
          {/* Option 1: Chuyên nghiệp / Lịch sự */}
          <div
            onClick={() => setSelectedStyle("professional")}
            className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
              selectedStyle === "professional"
                ? "border-[#e03c31] bg-red-50/40 ring-1 ring-red-200"
                : "border-slate-200 hover:border-slate-300 bg-white"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                <Layers className="w-3 h-3" /> Lịch sự & Chuyên nghiệp
              </span>
              <div
                className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                  selectedStyle === "professional"
                    ? "border-red-600 bg-red-600 text-white"
                    : "border-slate-300"
                }`}
              >
                {selectedStyle === "professional" && <Check className="w-3 h-3" />}
              </div>
            </div>
            <h4 className="font-bold text-xs text-slate-900 mb-1">{professionalResult.title}</h4>
            <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed whitespace-pre-line">
              {professionalResult.description}
            </p>
          </div>

          {/* Option 2: Trẻ trung / Gen Z */}
          <div
            onClick={() => setSelectedStyle("youthful")}
            className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
              selectedStyle === "youthful"
                ? "border-[#e03c31] bg-red-50/40 ring-1 ring-red-200"
                : "border-slate-200 hover:border-slate-300 bg-white"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800">
                <Zap className="w-3 h-3" /> Trẻ trung & Hướng sinh viên
              </span>
              <div
                className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                  selectedStyle === "youthful"
                    ? "border-red-600 bg-red-600 text-white"
                    : "border-slate-300"
                }`}
              >
                {selectedStyle === "youthful" && <Check className="w-3 h-3" />}
              </div>
            </div>
            <h4 className="font-bold text-xs text-slate-900 mb-1">{youthfulResult.title}</h4>
            <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed whitespace-pre-line">
              {youthfulResult.description}
            </p>
          </div>

          {/* Option 3: Ngắn gọn & Súc tích */}
          <div
            onClick={() => setSelectedStyle("concise")}
            className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
              selectedStyle === "concise"
                ? "border-[#e03c31] bg-red-50/40 ring-1 ring-red-200"
                : "border-slate-200 hover:border-slate-300 bg-white"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                <FileText className="w-3 h-3" /> Ngắn gọn & Súc tích
              </span>
              <div
                className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                  selectedStyle === "concise"
                    ? "border-red-600 bg-red-600 text-white"
                    : "border-slate-300"
                }`}
              >
                {selectedStyle === "concise" && <Check className="w-3 h-3" />}
              </div>
            </div>
            <h4 className="font-bold text-xs text-slate-900 mb-1">{conciseResult.title}</h4>
            <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed whitespace-pre-line">
              {conciseResult.description}
            </p>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRegenerate}
            disabled={isGenerating}
            className="text-xs text-slate-600 hover:text-slate-900"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin text-[#e03c31]" />
                Đang viết bằng AI...
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5 mr-1" /> Tạo lại phiên bản khác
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
              onClick={() => handleApply(currentResult.title, currentResult.description)}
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
