"use client";

import React, { useState } from "react";
import { Loader2, Plus, Sparkles } from "lucide-react";
import { useSuggestAmenitiesMutation, type AmenitySuggestion } from "@/store/api/aiApi";
import { PostListingFormData } from "./types";

interface AmenitySuggestionsProps {
  formData: PostListingFormData;
  onAdd: (amenityName: string) => void;
}

/**
 * Gợi ý tiện ích chủ trọ có thể đã quên đánh dấu, dựa trên mô tả vừa viết và ảnh vừa tải lên.
 * Hệ thống chỉ đề xuất kèm căn cứ; chủ trọ bấm từng mục để thêm, không có gì được tự thêm vào tin.
 */
export function AmenitySuggestions({ formData, onAdd }: AmenitySuggestionsProps) {
  const [suggest, { isLoading }] = useSuggestAmenitiesMutation();
  const [result, setResult] = useState<{ suggestions: AmenitySuggestion[]; photoScan: string } | null>(null);
  const [failed, setFailed] = useState(false);

  const imageUrls = formData.images
    .map((image) => image.cloudinaryUrl)
    .filter((url): url is string => Boolean(url));
  const hasInput = formData.description.trim().length >= 20 || imageUrls.length > 0;

  const handleSuggest = async () => {
    setFailed(false);
    try {
      const response = await suggest({
        title: formData.title,
        description: formData.description,
        imageUrls,
        selected: formData.amenities,
      }).unwrap();
      setResult(response.data);
    } catch {
      setResult(null);
      setFailed(true);
    }
  };

  // Mục đã được thêm thì biến khỏi danh sách gợi ý
  const pending = result?.suggestions.filter((item) => !formData.amenities.includes(item.name)) ?? [];

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-slate-800">Kiểm tra tiện ích còn thiếu</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Đối chiếu mô tả và ảnh với {formData.amenities.length} tiện ích bạn đã chọn ở bước 2. Tin đủ tiện ích sẽ
            xuất hiện đúng khi người thuê lọc tìm.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSuggest}
          disabled={!hasInput || isLoading}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {isLoading ? "Đang kiểm tra..." : result ? "Kiểm tra lại" : "Kiểm tra"}
        </button>
      </div>

      {!hasInput && (
        <p className="text-[11px] text-slate-500">Hãy viết mô tả hoặc tải ảnh lên trước khi kiểm tra.</p>
      )}

      {failed && (
        <p className="text-[11px] text-rose-600">Chưa kiểm tra được lúc này. Bạn vẫn có thể chọn tiện ích ở bước 2.</p>
      )}

      {result && pending.length === 0 && (
        <p className="text-[11px] text-slate-600">
          {result.suggestions.length > 0
            ? "Bạn đã thêm hết các tiện ích được gợi ý."
            : "Không thấy tiện ích nào bị bỏ sót so với mô tả và ảnh."}
        </p>
      )}

      {pending.length > 0 && (
        <ul className="space-y-1.5">
          {pending.map((item) => (
            <li key={item.name} className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-2.5 py-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-800">{item.name}</p>
                <p className="text-[11px] text-slate-500 break-words">{item.evidence}</p>
              </div>
              <button
                type="button"
                onClick={() => onAdd(item.name)}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Thêm
              </button>
            </li>
          ))}
        </ul>
      )}

      {result?.photoScan === "UNAVAILABLE" && (
        <p className="text-[11px] text-amber-700">
          Chưa đọc được ảnh lúc này nên kết quả chỉ dựa trên phần mô tả.
        </p>
      )}
    </div>
  );
}
