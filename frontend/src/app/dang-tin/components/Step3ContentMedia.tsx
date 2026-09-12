"use client";

import React, { useRef, useState, useMemo } from "react";
import {
  FileText,
  Sparkles,
  Camera,
  Trash2,
  Star,
  Upload,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { PostListingFormData, FormErrors, UploadedImageItem } from "./types";
import { AITitleDescModal } from "@/components/ai/AITitleDescModal";
import { uploadImages, deleteImage } from "@/lib/cloudinary";
import { formatPrice, cn } from "@/lib/utils";
import { toast } from "sonner";
import { Input } from "@/components/ui/Input";

interface Step3Props {
  formData: PostListingFormData;
  onChange: <K extends keyof PostListingFormData>(
    field: K,
    value: PostListingFormData[K]
  ) => void;
  errors: FormErrors;
}

export const Step3ContentMedia: React.FC<Step3Props> = ({
  formData,
  onChange,
  errors,
}) => {
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const cleanAddress = useMemo(() => {
    const parts = [
      formData.street,
      formData.ward,
      formData.district,
      formData.province,
    ]
      .map((s) => s?.trim())
      .filter((s) => Boolean(s) && s !== ",");
    return parts.length > 0 ? parts.join(", ") : "Khu vực trung tâm";
  }, [formData.street, formData.ward, formData.district, formData.province]);

  const aiInitialData = {
    address: cleanAddress,
    area: formData.area || 25,
    bedrooms: 1,
    bathrooms: 1,
    price: formatPrice(formData.monthlyPrice, true),
  };

  const handleApplyAI = (generatedTitle: string, generatedDescription: string) => {
    onChange("title", generatedTitle);
    onChange("description", generatedDescription);
    toast.success("Đã áp dụng nội dung AI!");
  };

  const handleFilesSelect = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const fileArray = Array.from(files);
    const currentCount = formData.images.length;
    if (currentCount + fileArray.length > 10) {
      toast.error("Tối đa 10 ảnh.");
      return;
    }

    const tempItems: UploadedImageItem[] = fileArray.map((file, idx) => ({
      id: `${Date.now()}_${idx}`,
      file,
      previewUrl: URL.createObjectURL(file),
      isCover: currentCount === 0 && idx === 0,
      isUploading: true,
      isUploaded: false,
    }));

    const updatedImages = [...formData.images, ...tempItems];
    onChange("images", updatedImages);

    setIsUploading(true);
    try {
      const uploadResults = (await uploadImages(fileArray, "tro-mate/listings")) || [];

      const finalizedImages = updatedImages.map((item) => {
        const foundIdx = tempItems.findIndex((t) => t.id === item.id);
        if (foundIdx !== -1 && uploadResults && uploadResults[foundIdx]) {
          return {
            ...item,
            cloudinaryUrl: uploadResults[foundIdx].url,
            publicId: uploadResults[foundIdx].publicId,
            isUploading: false,
            isUploaded: true,
          };
        }
        return item;
      });

      onChange("images", finalizedImages);
      if (uploadResults.length > 0) {
        toast.success(`Đã tải lên ${uploadResults.length} ảnh!`);
      }
    } catch (err: any) {
      console.error("Upload error:", err);
      toast.error(err.message || "Tải ảnh thất bại.");
      const rollbackImages = updatedImages.map((item) => ({
        ...item,
        isUploading: false,
      }));
      onChange("images", rollbackImages);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleSetCover = (id: string) => {
    const updated = formData.images.map((img) => ({
      ...img,
      isCover: img.id === id,
    }));
    onChange("images", updated);
  };

  const handleRemoveImage = async (id: string) => {
    const imgToRemove = formData.images.find((img) => img.id === id);
    const updated = formData.images.filter((img) => img.id !== id);

    if (imgToRemove?.isCover && updated.length > 0) {
      updated[0].isCover = true;
    }
    onChange("images", updated);

    if (imgToRemove?.publicId) {
      try {
        await deleteImage(imgToRemove.publicId);
      } catch (e) {
        console.warn("Could not delete image:", e);
      }
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-6">
      {/* 1. TIÊU ĐỀ & MÔ TẢ */}
      <div className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-800">
              Tiêu đề bài đăng <span className="text-rose-500">*</span>
            </label>
            <button
              type="button"
              onClick={() => setIsAIModalOpen(true)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 hover:text-amber-700 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI viết tin</span>
            </button>
          </div>
          <input
            type="text"
            maxLength={100}
            value={formData.title}
            onChange={(e) => onChange("title", e.target.value)}
            placeholder="VD: Phòng trọ khép kín full nội thất, ban công thoáng mát gần ĐH Bách Khoa"
            className={cn(
              "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm text-slate-800 focus:border-[#e03c31] focus:outline-none focus:ring-1 focus:ring-red-100 shadow-xs",
              errors.title && "border-rose-500"
            )}
          />
          <div className="mt-1 flex items-center justify-between">
            {errors.title ? (
              <p className="text-xs text-rose-600">{errors.title}</p>
            ) : <span />}
            <span className="text-[11px] text-slate-400">
              {formData.title.length}/100
            </span>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-800">
              Mô tả chi tiết <span className="text-rose-500">*</span>
            </label>
            <span className="text-[11px] text-slate-400">
              {formData.description.length}/3000
            </span>
          </div>
          <textarea
            rows={5}
            maxLength={3000}
            value={formData.description}
            onChange={(e) => onChange("description", e.target.value)}
            placeholder="Mô tả cụ thể về tiện nghi, giờ giấc, an ninh, phụ phí và điều kiện cho thuê..."
            className={cn(
              "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm text-slate-800 focus:border-[#e03c31] focus:outline-none focus:ring-1 focus:ring-red-100 shadow-xs leading-relaxed",
              errors.description && "border-rose-500"
            )}
          />
          {errors.description && (
            <p className="mt-1 text-xs text-rose-600">{errors.description}</p>
          )}
        </div>
      </div>

      {/* 2. HÌNH ẢNH */}
      <div className="pt-4 border-t border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-800">
            Hình ảnh thực tế ({formData.images.length}/10) <span className="text-rose-500">*</span>
          </label>
          <span className="text-[11px] text-slate-400">Tối đa 10 ảnh</span>
        </div>

        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFilesSelect(e.dataTransfer.files);
          }}
          className={cn(
            "border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors",
            isUploading
              ? "border-[#e03c31] bg-red-50/20"
              : "border-slate-200 hover:border-[#e03c31] hover:bg-slate-50"
          )}
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={(e) => handleFilesSelect(e.target.files)}
            multiple
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
          />

          {isUploading ? (
            <div className="flex items-center justify-center gap-2 text-xs text-slate-600 py-1">
              <Loader2 className="w-4 h-4 text-[#e03c31] animate-spin" />
              <span>Đang tải ảnh...</span>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 text-xs text-slate-600 py-1">
              <Upload className="w-4 h-4 text-slate-400" />
              <span>Bấm hoặc kéo thả để tải ảnh lên</span>
            </div>
          )}
        </div>

        {errors.images && (
          <p className="text-xs text-rose-600">{errors.images}</p>
        )}

        {formData.images.length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 pt-1">
            {formData.images.map((img) => (
              <div
                key={img.id}
                className={cn(
                  "relative group rounded-lg overflow-hidden border bg-slate-100 aspect-4/3 shadow-xs",
                  img.isCover ? "border-[#e03c31] ring-2 ring-red-200" : "border-slate-200"
                )}
              >
                <img
                  src={img.cloudinaryUrl || img.previewUrl}
                  alt="Ảnh phòng"
                  className="w-full h-full object-cover"
                />

                {img.isCover && (
                  <div className="absolute top-1 left-1 bg-[#e03c31] text-white text-[9px] font-semibold px-1.5 py-0.2 rounded">
                    Ảnh bìa
                  </div>
                )}

                {img.isUploading && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <Loader2 className="w-5 h-5 text-white animate-spin" />
                  </div>
                )}

                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                  {!img.isCover && (
                    <button
                      type="button"
                      onClick={() => handleSetCover(img.id)}
                      title="Đặt làm ảnh bìa"
                      className="p-1 rounded-full bg-white text-slate-700 hover:text-amber-600 text-xs transition-colors cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(img.id)}
                    title="Xóa"
                    className="p-1 rounded-full bg-white text-slate-700 hover:text-rose-600 text-xs transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. THÔNG TIN LIÊN HỆ */}
      <div className="pt-4 border-t border-slate-100 space-y-3">
        <label className="block text-xs font-semibold text-slate-800">
          Thông tin liên hệ
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            label="Họ tên *"
            placeholder="VD: Nguyễn Văn A"
            value={formData.contactName}
            onChange={(e) => onChange("contactName", e.target.value)}
            error={errors.contactName}
          />

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Số điện thoại *
              </label>
              <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1 rounded">
                ✓ Đã xác thực
              </span>
            </div>
            <Input
              placeholder="VD: 0912 345 678"
              value={formData.contactPhone}
              onChange={(e) => onChange("contactPhone", e.target.value)}
              error={errors.contactPhone}
            />
          </div>

          <Input
            label="Email"
            placeholder="VD: nguyenvana@gmail.com"
            value={formData.contactEmail}
            onChange={(e) => onChange("contactEmail", e.target.value)}
          />
        </div>
      </div>

      <AITitleDescModal
        isOpen={isAIModalOpen}
        onClose={() => setIsAIModalOpen(false)}
        initialData={aiInitialData}
        onApply={handleApplyAI}
      />
    </div>
  );
};
