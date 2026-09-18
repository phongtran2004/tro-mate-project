"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Sparkles, Check, RefreshCw, Layers } from "lucide-react";
import { AI_SAMPLE_TEMPLATES } from "@/data/aiData";

interface AITitleDescModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData: {
    address: string;
    area: number;
    bedrooms: number;
    bathrooms: number;
    price: string;
  };
  onApply: (title: string, description: string) => void;
}

export function AITitleDescModal({ isOpen, onClose, initialData, onApply }: AITitleDescModalProps) {
  const [selectedStyle, setSelectedStyle] = useState<"professional" | "youthful">("professional");
  const [isGenerating, setIsGenerating] = useState(false);

  const safeData = {
    address: initialData.address || "Khu vực trung tâm, TP. Hồ Chí Minh",
    area: initialData.area || 30,
    bedrooms: initialData.bedrooms || 2,
    bathrooms: initialData.bathrooms || 2,
    price: initialData.price || "3.5 triệu/tháng",
  };

  const currentResult = AI_SAMPLE_TEMPLATES[selectedStyle](safeData);
  const professionalResult = AI_SAMPLE_TEMPLATES.professional(safeData);
  const youthfulResult = AI_SAMPLE_TEMPLATES.youthful(safeData);

  const handleApply = (title: string, description: string) => {
    onApply(title, description);
    onClose();
  };

  const handleRegenerate = () => {
    setIsGenerating(true);
    setTimeout(() => {
      setIsGenerating(false);
    }, 400);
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
      description="Trợ lý AI tự động viết nội dung hấp dẫn, thu hút người thuê phù hợp"
    >
      <div className="space-y-4">
        {/* Style Selection Options */}
        <div className="space-y-3">
          {/* Option 1: Chuyên nghiệp / Lịch sự */}
          <div
            onClick={() => setSelectedStyle("professional")}
            className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${selectedStyle === "professional"
                ? "border-[#e03c31] bg-red-50/40 ring-1 ring-red-200"
                : "border-slate-200 hover:border-slate-300 bg-white"
              }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                <Layers className="w-3 h-3" /> Lịch sự & Chuyên nghiệp
              </span>
              <div
                className={`w-4 h-4 rounded-full border flex items-center justify-center ${selectedStyle === "professional" ? "border-red-600 bg-red-600 text-white" : "border-slate-300"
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
            className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${selectedStyle === "youthful"
                ? "border-[#e03c31] bg-red-50/40 ring-1 ring-red-200"
                : "border-slate-200 hover:border-slate-300 bg-white"
              }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800">
                <Sparkles className="w-3 h-3" /> Trẻ trung & Hướng sinh viên
              </span>
              <div
                className={`w-4 h-4 rounded-full border flex items-center justify-center ${selectedStyle === "youthful" ? "border-red-600 bg-red-600 text-white" : "border-slate-300"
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
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRegenerate}
            isLoading={isGenerating}
            className="text-xs text-slate-600 hover:text-slate-900"
          >
            <RefreshCw className="w-3.5 h-3.5 mr-1" /> Tạo lại phiên bản khác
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
