"use client";

import React, { useRef, useState, useMemo } from "react";
import Image from "next/image";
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
  Video,
  Film,
  Play,
  RefreshCw,
  X,
} from "lucide-react";
import { PostListingFormData, FormErrors, UploadedImageItem } from "./types";
import { AITitleDescModal } from "@/components/ai/AITitleDescModal";
import { AmenitySuggestions } from "./AmenitySuggestions";
import { formatPrice, cn } from "@/lib/utils";
import { toast } from "sonner";
import { Input } from "@/components/ui/Input";
import { uploadImage, uploadVideo, deleteVideo } from "@/lib/cloudinary";

interface Step3Props {
  formData: PostListingFormData;
  onChange: <K extends keyof PostListingFormData>(
    field: K,
    value: PostListingFormData[K] | ((prev: PostListingFormData[K]) => PostListingFormData[K])
  ) => void;
  errors: FormErrors;
}

const ROOM_CATEGORY_LABEL: Record<string, string> = {
  PHONG_TRO: "Phòng trọ",
  CAN_HO_MINI: "Căn hộ mini / Studio",
  KTX_SLEEPBOX: "Ký túc xá / Sleepbox",
  O_GHEP: "Phòng ở ghép",
};

export const Step3ContentMedia: React.FC<Step3Props> = ({
  formData,
  onChange,
  errors,
}) => {
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);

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

  // Chỉ gửi cho AI những gì chủ trọ đã nhập: ô trống thì để trống, không điền số giả (AI sẽ viết sai vào tin)
  const aiInitialData = {
    address: cleanAddress,
    area: formData.area > 0 ? formData.area : undefined,
    price: formData.monthlyPrice > 0 ? formatPrice(formData.monthlyPrice, true) : undefined,
    roomType: ROOM_CATEGORY_LABEL[formData.category],
    amenities: formData.amenities,
  };

  const handleApplyAI = (generatedTitle: string, generatedDescription: string) => {
    onChange("title", generatedTitle);
    onChange("description", generatedDescription);
    toast.success("Đã áp dụng nội dung AI!");
  };

  const unifiedInputRef = useRef<HTMLInputElement>(null);

  const handleMediaFilesSelect = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const fileList = Array.from(files);
    const videoFiles = fileList.filter(
      (f) => f.type.startsWith("video/") || f.name.match(/\.(mp4|mov|webm|mkv)$/i)
    );
    const imageFiles = fileList.filter(
      (f) => f.type.startsWith("image/") || f.name.match(/\.(jpg|jpeg|png|webp)$/i)
    );

    let imagesAdded = 0;
    let videoProcessed = false;

    // 1. Xử lý Video (tối đa 1 video) - Kiểm tra dung lượng & thời lượng ≤ 60s trước khi cho phép tải lên
    if (videoFiles.length > 0) {
      const vidFile = videoFiles[0];
      const MAX_SIZE = 50 * 1024 * 1024;
      if (vidFile.size > MAX_SIZE) {
        toast.error("Dung lượng video vượt quá 50MB. Vui lòng chọn video nhẹ hơn.");
        if (unifiedInputRef.current) unifiedInputRef.current.value = "";
        return;
      }

      if (formData.videoPreviewUrl && formData.videoPreviewUrl.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(formData.videoPreviewUrl);
        } catch {}
      }

      const previewUrl = URL.createObjectURL(vidFile);
      const tempVideo = document.createElement("video");
      tempVideo.preload = "metadata";
      tempVideo.src = previewUrl;

      // Hàm kiểm tra thời lượng video: Chặn lập tức nếu trên 60s
      const checkDurationAndProceed = (duration: number) => {
        if (duration > 60.5) {
          try {
            URL.revokeObjectURL(previewUrl);
          } catch {}
          toast.error(
            `Thời lượng video quá dài (${Math.round(duration)}s > 60s). Hệ thống chỉ cho phép video dưới 60s. Vui lòng cắt ngắn hoặc chọn video khác.`,
            { duration: 7000 }
          );
          if (unifiedInputRef.current) unifiedInputRef.current.value = "";
          return;
        }

        // Thời lượng hợp lệ <= 60s: Bắt đầu hiển thị thẻ loading và quét AI Vision
        onChange("videoFile", vidFile);
        onChange("videoPreviewUrl", previewUrl);
        onChange("videoUrl", null);
        onChange("videoThumbnail", null);
        onChange("videoPublicId", null);
        onChange("isVideoUploading", true);
        onChange("videoUploadProgress", 20);

        (async () => {
          try {
            const res = await uploadVideo(vidFile, "tro-mate/videos", (progress) => {
              onChange("videoUploadProgress", Math.min(90, Math.max(20, progress)));
            });
            onChange("videoUrl", res.url);
            onChange("videoThumbnail", res.thumbnailUrl);
            onChange("videoPublicId", res.publicId);
            onChange("videoUploadProgress", 100);
            onChange("isVideoUploading", false);
            toast.success("Video đã vượt qua kiểm duyệt AI an toàn và sẵn sàng!");
          } catch (uploadErr: any) {
            console.error("AI video scan error:", uploadErr);
            const errMsg = uploadErr?.message || "Video không đáp ứng tiêu chuẩn kiểm duyệt hoặc tải lên thất bại.";
            toast.error(errMsg, { duration: 7000 });
            onChange("videoFile", null);
            onChange("videoPreviewUrl", null);
            onChange("videoUrl", null);
            onChange("videoThumbnail", null);
            onChange("videoPublicId", null);
            onChange("isVideoUploading", false);
            onChange("videoUploadProgress", 0);
          }
        })();
      };

      tempVideo.onloadedmetadata = () => {
        checkDurationAndProceed(tempVideo.duration);
      };

      // Phòng trường hợp một số trình duyệt không bắn onloadedmetadata
      tempVideo.onerror = () => {
        checkDurationAndProceed(tempVideo.duration || 0);
      };
    }

    // 2. Xử lý Ảnh (tối đa 10 ảnh) - Quét AI Vision & Upload tức thì
    if (imageFiles.length > 0) {
      const currentCount = formData.images.length;
      if (currentCount >= 10) {
        toast.error("Đã đạt giới hạn tối đa 10 ảnh.");
      } else {
        const allowedImages = imageFiles.slice(0, 10 - currentCount);
        if (imageFiles.length > allowedImages.length) {
          toast.warning(`Chỉ có thể thêm tối đa ${allowedImages.length} ảnh nữa (tổng 10 ảnh).`);
        }

        const newItems: UploadedImageItem[] = allowedImages.map((file, idx) => ({
          id: `${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 7)}`,
          file,
          previewUrl: URL.createObjectURL(file),
          isCover: currentCount === 0 && idx === 0,
          isUploading: true,
          isUploaded: false,
        }));

        onChange("images", [...formData.images, ...newItems]);
        imagesAdded = newItems.length;

        // Quét AI và tải lên ngay lập tức từng ảnh
        newItems.forEach(async (item) => {
          try {
            const res = await uploadImage(item.file!, "tro-mate/listings");
            onChange("images", (prevList: UploadedImageItem[]) =>
              prevList.map((img) =>
                img.id === item.id
                  ? {
                      ...img,
                      isUploading: false,
                      isUploaded: true,
                      cloudinaryUrl: res.url,
                      publicId: res.publicId,
                    }
                  : img
              )
            );
          } catch (err: any) {
            const errMsg =
              err?.message ||
              "Hình ảnh không phù hợp với quy chuẩn đăng tin của Trọ Mate. Vui lòng chọn hình ảnh khác.";
            toast.error(errMsg);
            // Gỡ bỏ ngay ảnh vi phạm khỏi giao diện
            onChange("images", (prevList: UploadedImageItem[]) =>
              prevList.filter((img) => img.id !== item.id)
            );
          }
        });
      }
    }

    if (unifiedInputRef.current) {
      unifiedInputRef.current.value = "";
    }
  };

  const handleSetCover = (id: string) => {
    const updated = formData.images.map((img) => ({
      ...img,
      isCover: img.id === id,
    }));
    onChange("images", updated);
  };

  const handleRemoveImage = (id: string) => {
    const imgToRemove = formData.images.find((img) => img.id === id);
    const updated = formData.images.filter((img) => img.id !== id);

    if (imgToRemove?.isCover && updated.length > 0) {
      updated[0].isCover = true;
    }
    onChange("images", updated);

    if (imgToRemove?.previewUrl && imgToRemove.previewUrl.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(imgToRemove.previewUrl);
      } catch {
        // ignore
      }
    }
  };

  const handleRemoveVideo = () => {
    if (formData.videoPreviewUrl && formData.videoPreviewUrl.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(formData.videoPreviewUrl);
      } catch {}
    }
    onChange("videoFile", null);
    onChange("videoPreviewUrl", null);
    onChange("videoUrl", null);
    onChange("videoThumbnail", null);
    onChange("videoPublicId", null);
    onChange("videoUploadProgress", 0);
    onChange("isVideoUploading", false);

    if (unifiedInputRef.current) {
      unifiedInputRef.current.value = "";
    }
    toast.info("Đã xóa video khỏi bài đăng.");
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
              className="group relative inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-extrabold text-white bg-gradient-to-r from-[#6366f1] via-[#8b5cf6] to-[#d946ef] hover:from-[#4f46e5] hover:via-[#7c3aed] hover:to-[#c026d3] shadow-md shadow-indigo-500/30 hover:shadow-lg hover:shadow-purple-500/40 hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer overflow-hidden border border-white/40 ring-1 ring-white/20"
            >
              <span className="relative flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-amber-200 fill-amber-300 filter drop-shadow-[0_0_6px_rgba(252,211,77,1)] animate-pulse transition-transform duration-300 group-hover:rotate-12 group-hover:scale-125" />
              </span>
              <span className="tracking-wide text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)]">Tạo với AI</span>
              {/* Shimmer sweep effect */}
              <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/35 to-transparent pointer-events-none" />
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

      {/* 2. FILE HÌNH ẢNH & VIDEO THỰC TẾ */}
      <div className="pt-4 border-t border-slate-100 space-y-3.5">
        <div className="flex items-center gap-2">
          <label className="text-xs font-bold text-slate-800">
            Hình ảnh & Video thực tế <span className="text-rose-500">*</span>
          </label>
          {/* <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <Sparkles className="w-3 h-3 text-amber-500" />
            Khuyên dùng video • Tăng 3x lượt gọi
          </span> */}
        </div>

        {/* Input file chung ẩn nhận cả ảnh và video */}
        <input
          type="file"
          ref={unifiedInputRef}
          onChange={(e) => handleMediaFilesSelect(e.target.files)}
          multiple
          accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm,video/x-matroska"
          className="hidden"
        />

        {/* Khu vực Dropzone chung */}
        <div
          onClick={() => unifiedInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleMediaFilesSelect(e.dataTransfer.files);
          }}
          className="group border-2 border-dashed border-slate-200 hover:border-slate-400 hover:bg-slate-50/50 rounded-xl p-5 text-center cursor-pointer transition-all duration-200"
        >
          <div className="flex flex-col items-center justify-center gap-2 text-slate-600 py-1">
            <div className="w-10 h-10 rounded-full bg-amber-50 group-hover:bg-amber-100 flex items-center justify-center text-amber-600 transition-colors">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">
                Bấm hoặc kéo thả ảnh & video vào đây
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Hỗ trợ ảnh JPG, PNG, WebP (tối đa 10 ảnh) • Video MP4, MOV, WebM (tối đa 1 video ≤ 50MB, dưới 60s)
              </p>
            </div>
          </div>
        </div>

        {errors.images && (
          <p className="text-xs text-rose-600 font-medium">{errors.images}</p>
        )}

        {/* DANH SÁCH FILE ĐÃ CHỌN (Gồm cả Video & Ảnh) */}
        {(formData.videoUrl || (formData.isVideoUploading && formData.videoPreviewUrl) || formData.images.length > 0) && (
          <div className="space-y-3 pt-1">
            {/* 1. Preview Video (chỉ hiển thị sau khi đã tải lên và AI kiểm duyệt thành công) */}
            {formData.videoUrl && !formData.isVideoUploading && (
              <div className="rounded-xl border border-slate-200 bg-slate-900 overflow-hidden shadow-xs">
                <div className="relative aspect-video max-h-[300px] w-full bg-black flex items-center justify-center">
                  <video
                    src={formData.videoUrl}
                    poster={formData.videoThumbnail || undefined}
                    controls
                    playsInline
                    className="w-full h-full max-h-[300px] object-contain"
                  />
                  <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1">
                    <Film className="w-3 h-3 text-amber-400" />
                    Video phòng trọ thực tế
                  </div>
                </div>

                <div className="p-2.5 bg-white border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Video đã sẵn sàng
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => unifiedInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Đổi video khác
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveVideo}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Xóa video
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 2. Grid Danh sách Media (Gồm Video đang quét AI và Ảnh) */}
            {(formData.images.length > 0 || (formData.isVideoUploading && formData.videoPreviewUrl)) && (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                {/* Thẻ Video đang quét AI - Đồng bộ hoàn toàn theo style của Ảnh */}
                {formData.isVideoUploading && formData.videoPreviewUrl && (
                  <div className="relative group rounded-lg overflow-hidden border border-indigo-300 bg-slate-950 aspect-4/3 shadow-xs">
                    <video
                      src={formData.videoPreviewUrl}
                      className="w-full h-full object-cover opacity-60"
                      muted
                      playsInline
                    />
                    <div className="absolute top-1 left-1 bg-indigo-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow-xs flex items-center gap-1 z-10">
                      <Film className="w-2.5 h-2.5" />
                      <span>Video</span>
                    </div>
                    <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-[2px] flex flex-col items-center justify-center gap-1.5 z-20 px-2 text-center pointer-events-none">
                      <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
                      <span className="text-[10px] font-bold text-white tracking-tight leading-tight">
                        AI đang quét video...
                      </span>
                    </div>
                  </div>
                )}

                {/* Danh sách Ảnh */}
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

                    {img.isUploading && (
                      <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-[2px] flex flex-col items-center justify-center gap-1.5 z-10 px-2 text-center pointer-events-none">
                        <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
                        <span className="text-[10px] font-bold text-white tracking-tight leading-tight">AI đang quét ảnh...</span>
                      </div>
                    )}

                    {img.isCover && (
                      <div className="absolute top-1 left-1 bg-[#e03c31] text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow-xs">
                        Ảnh bìa
                      </div>
                    )}

                    {!img.isUploading && (
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                        {!img.isCover && (
                          <button
                            type="button"
                            onClick={() => handleSetCover(img.id)}
                            title="Đặt làm ảnh bìa"
                            className="p-1.5 rounded-full bg-white text-slate-700 hover:text-amber-600 text-xs transition-colors cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(img.id)}
                          title="Xóa ảnh"
                          className="p-1.5 rounded-full bg-white text-slate-700 hover:text-rose-600 text-xs transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <AmenitySuggestions
        formData={formData}
        onAdd={(name) => onChange("amenities", (prev) => (prev.includes(name) ? prev : [...prev, name]))}
      />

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
