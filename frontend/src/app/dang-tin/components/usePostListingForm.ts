"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  PostListingFormData,
  PostListingStep,
  FormErrors,
  UploadedImageItem,
} from "./types";
import {
  useGetMyPropertiesQuery,
  useCreatePropertyMutation,
  useCreateRoomMutation,
  useUpdateRoomMutation,
} from "@/store/api/propertyApi";
import { useCreateListingMutation, useUpdateListingMutation, useUpgradeListingVipMutation, useGetAmenitiesQuery } from "@/store/api/listingApi";
import { uploadImages, uploadVideo } from "@/lib/cloudinary";
import { VIPTier, RoomListing } from "@/types/listing";
import { toast } from "sonner";
import { detectBannedWords } from "./moderationValidator";

interface UsePostListingFormOptions {
  editListingId?: string;
  existingListing?: RoomListing | null;
  /** Phòng được chọn sẵn khi chủ trọ bấm "Đăng tin" từ màn hình Dãy trọ & phòng. */
  presetRoomId?: string;
}

const INITIAL_FORM_DATA: PostListingFormData = {
  propertyMode: "EXISTING_PROPERTY",
  selectedPropertyId: "",
  selectedRoomId: "",
  newPropertyName: "",
  category: "PHONG_TRO",
  province: "TP. Hồ Chí Minh",
  district: "Quận Tân Phú",
  ward: "",
  street: "",
  roomNumber: "101",
  floor: 1,
  coordinateLat: null,
  coordinateLng: null,

  monthlyPrice: 3500000,
  deposit: 3500000,
  electricity: 3500,
  water: 80000,
  internet: 80000,
  area: 25,
  amenities: [
    "Điều hòa / Máy lạnh",
    "Vệ sinh khép kín",
    "Khóa vân tay / Thẻ từ",
  ],

  title: "",
  description: "",
  images: [],
  videoFile: null,
  videoPreviewUrl: null,
  videoUrl: null,
  videoThumbnail: null,
  videoPublicId: null,
  isVideoUploading: false,
  videoUploadProgress: 0,
  contactName: "",
  contactPhone: "",
  contactEmail: "",

  selectedTier: "NORMAL",
  durationDays: 7,
  startDate: new Date().toISOString().split("T")[0],
  voucher: null,
};

export function usePostListingForm(options?: UsePostListingFormOptions) {
  const { editListingId, existingListing, presetRoomId } = options || {};
  const isEditMode = !!editListingId;
  const { user, isAuthenticated, refreshWallet, updateProfile } = useAuth();

  const [formData, setFormData] = useState<PostListingFormData>(INITIAL_FORM_DATA);
  const [currentStep, setCurrentStep] = useState<PostListingStep>(1);
  const [maxAccessibleStep, setMaxAccessibleStep] = useState<PostListingStep>(isEditMode ? 4 : 1);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasPopulated, setHasPopulated] = useState(false);

  // Success listing info for modal
  const [successListing, setSuccessListing] = useState<{
    id: string;
    title: string;
    tier: VIPTier;
    address: string;
    status?: string;
    rejectionReason?: string | null;
    aiTrustScore?: number | null;
    vipDeferred?: boolean;
  } | null>(null);

  // Queries & Mutations
  const { data: userProperties = [], isLoading: isLoadingProperties, refetch: refetchProperties } =
    useGetMyPropertiesQuery();
  const [createProperty] = useCreatePropertyMutation();
  const [createRoom] = useCreateRoomMutation();
  const [updateRoomApi] = useUpdateRoomMutation();
  const [createListing] = useCreateListingMutation();
  const [updateListingApi] = useUpdateListingMutation();
  const [upgradeVipApi] = useUpgradeListingVipMutation();
  const { data: allAmenities = [] } = useGetAmenitiesQuery();

  // Populate form from existing listing data (edit mode)
  useEffect(() => {
    if (isEditMode && existingListing && !hasPopulated) {
      setFormData((prev) => ({
        ...prev,
        // Step 1 — Property & Room
        propertyMode: existingListing.propertyId ? "EXISTING_PROPERTY" : "NEW_PROPERTY",
        selectedPropertyId: existingListing.propertyId || "",
        selectedRoomId: existingListing.roomId || "",
        roomNumber: existingListing.roomNumber || prev.roomNumber,
        category: existingListing.category || "PHONG_TRO",
        province: existingListing.location?.province || prev.province,
        district: existingListing.location?.district || prev.district,
        ward: existingListing.location?.ward || prev.ward,
        street: existingListing.location?.street || prev.street,
        floor: existingListing.floor || 1,
        // Step 2
        monthlyPrice: existingListing.price?.monthly || prev.monthlyPrice,
        deposit: existingListing.price?.deposit || prev.deposit,
        electricity: existingListing.price?.electricity || prev.electricity,
        water: existingListing.price?.water || prev.water,
        internet: existingListing.price?.internet || prev.internet,
        area: existingListing.area || prev.area,
        amenities: existingListing.amenities || prev.amenities,
        // Step 3
        title: existingListing.title || "",
        description: existingListing.description || "",
        contactName: existingListing.landlord?.name || prev.contactName,
        contactPhone: existingListing.landlord?.phoneNumber || prev.contactPhone,
        images: (existingListing.images || []).map((url, i) => ({
          id: `existing-${i}`,
          previewUrl: url,
          isCover: i === 0,
          isUploaded: true,
          cloudinaryUrl: url,
        })),
        videoUrl: existingListing.videoUrl || null,
        videoThumbnail: existingListing.videoThumbnail || null,
        videoPreviewUrl: existingListing.videoUrl || null,
        // Step 4
        selectedTier: existingListing.vipTier || "NORMAL",
        // GPS coordinates — dùng rawCoordinates (GPS thực từ DB), KHÔNG dùng coordinates (có thể là jittered fallback)
        coordinateLat: existingListing.location?.rawCoordinates?.lat ?? null,
        coordinateLng: existingListing.location?.rawCoordinates?.lng ?? null,
      }));
      setHasPopulated(true);
    }
  }, [isEditMode, existingListing, hasPopulated]);

  // Chọn sẵn dãy trọ và phòng khi mở từ màn hình Dãy trọ & phòng (giống như chủ trọ tự chọn ở bước 1)
  const [hasPresetRoom, setHasPresetRoom] = useState(false);
  useEffect(() => {
    if (isEditMode || !presetRoomId || hasPresetRoom || userProperties.length === 0) return;
    setHasPresetRoom(true);
    const property = userProperties.find((p) => p.rooms.some((r) => r.id === presetRoomId));
    const room = property?.rooms.find((r) => r.id === presetRoomId);
    if (!property || !room) return;
    setFormData((prev) => ({
      ...prev,
      propertyMode: "EXISTING_PROPERTY",
      selectedPropertyId: property.id,
      selectedRoomId: room.id,
      province: property.province || prev.province,
      district: property.district || prev.district,
      ward: property.ward || prev.ward,
      street: property.address || prev.street,
      roomNumber: room.roomNumber || prev.roomNumber,
      floor: room.floor || prev.floor,
      area: room.area || prev.area,
      amenities: room.amenities.length > 0 ? room.amenities : prev.amenities,
    }));
  }, [isEditMode, presetRoomId, hasPresetRoom, userProperties]);

  // Tự động điền thông tin người liên hệ từ User Profile
  useEffect(() => {
    if (user) {
      setFormData((prev) => {
        const nextName = prev.contactName || user.fullName || "";
        const nextPhone = prev.contactPhone || user.phoneNumber || "";
        const nextEmail = prev.contactEmail || user.email || "";
        if (
          prev.contactName === nextName &&
          prev.contactPhone === nextPhone &&
          prev.contactEmail === nextEmail
        ) {
          return prev;
        }
        return {
          ...prev,
          contactName: nextName,
          contactPhone: nextPhone,
          contactEmail: nextEmail,
        };
      });
    }
  }, [user]);

  // Khởi tạo propertyMode lần đầu tiên khi tải xong danh sách nhà trọ
  const hasInitializedPropertyModeRef = useRef(false);
  useEffect(() => {
    if (isLoadingProperties || isEditMode) return;

    if (!hasInitializedPropertyModeRef.current) {
      hasInitializedPropertyModeRef.current = true;
      if (userProperties.length > 0) {
        const firstProp = userProperties[0];
        setFormData((prev) => ({
          ...prev,
          propertyMode: "EXISTING_PROPERTY",
          selectedPropertyId: prev.selectedPropertyId || firstProp.id,
          province: firstProp.province || prev.province,
          district: firstProp.district || prev.district,
          ward: firstProp.ward || prev.ward,
          street: firstProp.address || prev.street,
        }));
      } else {
        setFormData((prev) => ({
          ...prev,
          propertyMode: "NEW_PROPERTY",
        }));
      }
      return;
    }

    // Nếu đã khởi tạo và danh sách nhà trọ cập nhật sau, tự động gán selectedPropertyId nếu chưa có
    if (userProperties.length > 0) {
      setFormData((prev) => {
        if (prev.selectedPropertyId) return prev;
        const firstProp = userProperties[0];
        return {
          ...prev,
          selectedPropertyId: firstProp.id,
          ...(prev.propertyMode === "EXISTING_PROPERTY" && {
            province: firstProp.province || prev.province,
            district: firstProp.district || prev.district,
            ward: firstProp.ward || prev.ward,
            street: firstProp.address || prev.street,
          }),
        };
      });
    }
  }, [isLoadingProperties, userProperties, isEditMode]);

  // Handler cập nhật form field (hỗ trợ cả giá trị trực tiếp và callback function) kèm Realtime Validation
  const updateFormField = useCallback(
    <K extends keyof PostListingFormData>(
      field: K,
      value: PostListingFormData[K] | ((prev: PostListingFormData[K]) => PostListingFormData[K])
    ) => {
      let resolvedValue: PostListingFormData[K];
      setFormData((prev) => {
        resolvedValue = typeof value === "function" ? (value as any)(prev[field]) : value;
        return {
          ...prev,
          [field]: resolvedValue,
        };
      });

      // Realtime validation ngay tại ô nhập
      setErrors((prev) => {
        const copy = { ...prev };
        const val = typeof value === "function" ? (value as any)(formData[field]) : value;

        // 1. Kiểm tra văn bản vi phạm (Tiêu đề & Mô tả)
        if (field === "title") {
          const titleStr = String(val || "");
          const banned = detectBannedWords(titleStr);
          if (banned) {
            copy.title = `Tiêu đề chứa từ ngữ không phù hợp với tiêu chuẩn cộng đồng ("${banned}").`;
          } else {
            delete copy.title;
          }
          return copy;
        }

        if (field === "description") {
          const descStr = String(val || "");
          const banned = detectBannedWords(descStr);
          if (banned) {
            copy.description = `Mô tả chứa từ ngữ không phù hợp với tiêu chuẩn cộng đồng ("${banned}").`;
          } else {
            delete copy.description;
          }
          return copy;
        }

        // 2. Ép buộc khoảng số liệu hợp lý ngay tại ô nhập (Regex & Range validation)
        if (field === "monthlyPrice") {
          const num = Number(val) || 0;
          if (num > 0 && num < 200_000) {
            copy.monthlyPrice = "Giá thuê tối thiểu từ 200.000 đ/tháng (vui lòng không nhập giá ảo)";
          } else if (num > 100_000_000) {
            copy.monthlyPrice = "Giá thuê không được vượt quá 100.000.000 đ/tháng";
          } else {
            delete copy.monthlyPrice;
          }
          return copy;
        }

        if (field === "area") {
          const num = Number(val) || 0;
          if (num > 0 && num < 5) {
            copy.area = "Diện tích phòng tối thiểu phải từ 5 m²";
          } else if (num > 500) {
            copy.area = "Diện tích phòng trọ tối đa không quá 500 m²";
          } else {
            delete copy.area;
          }
          return copy;
        }

        if (field === "deposit") {
          const num = Number(val) || 0;
          if (num < 0) {
            copy.deposit = "Tiền cọc không thể là số âm";
          } else if (num > 200_000_000) {
            copy.deposit = "Tiền cọc không vượt quá 200.000.000 đ";
          } else {
            delete copy.deposit;
          }
          return copy;
        }

        if (field === "electricity") {
          const num = Number(val) || 0;
          if (num < 0) {
            copy.electricity = "Đơn giá điện không thể là số âm";
          } else if (num > 20_000) {
            copy.electricity = "Đơn giá điện tối đa không quá 20.000 đ/kWh";
          } else {
            delete copy.electricity;
          }
          return copy;
        }

        if (field === "water") {
          const num = Number(val) || 0;
          if (num < 0) {
            copy.water = "Chi phí nước không thể là số âm";
          } else if (num > 500_000) {
            copy.water = "Chi phí nước tối đa không quá 500.000 đ";
          } else {
            delete copy.water;
          }
          return copy;
        }

        if (field === "internet") {
          const num = Number(val) || 0;
          if (num < 0) {
            copy.internet = "Chi phí Internet không thể là số âm";
          } else if (num > 500_000) {
            copy.internet = "Chi phí Internet tối đa không quá 500.000 đ/tháng";
          } else {
            delete copy.internet;
          }
          return copy;
        }

        if (field === "floor") {
          const num = Number(val);
          if (!isNaN(num) && (num < -3 || num > 100)) {
            copy.floor = "Số tầng hợp lệ từ -3 đến 100";
          } else {
            delete copy.floor;
          }
          return copy;
        }

        if (field === "contactPhone") {
          const phoneStr = String(val || "").trim();
          if (phoneStr && !/^(0|\+84)(3|5|7|8|9)[0-9]{8}$/.test(phoneStr)) {
            copy.contactPhone = "Số điện thoại không đúng định dạng (VD: 0987654321)";
          } else {
            delete copy.contactPhone;
          }
          return copy;
        }

        if (copy[field as string]) {
          delete copy[field as string];
        }
        return copy;
      });
    },
    [formData]
  );

  // Validation từng bước nghiêm ngặt
  const validateStep = (step: PostListingStep): boolean => {
    const newErrors: FormErrors = {};

    if (step === 1) {
      if (formData.propertyMode === "EXISTING_PROPERTY") {
        if (!formData.selectedPropertyId) {
          newErrors.selectedPropertyId = "Vui lòng chọn cơ sở nhà trọ";
        }
      } else {
        if (!formData.newPropertyName.trim()) {
          newErrors.newPropertyName = "Vui lòng nhập tên nhà trọ / toà nhà";
        }
        if (!formData.district.trim()) {
          newErrors.district = "Vui lòng chọn quận/huyện";
        }
        if (!formData.ward.trim()) {
          newErrors.ward = "Vui lòng nhập phường/xã";
        }
        if (!formData.street.trim()) {
          newErrors.street = "Vui lòng nhập số nhà, tên đường";
        }
      }
      if (!formData.roomNumber.trim()) {
        newErrors.roomNumber = "Vui lòng nhập tên hoặc số phòng";
      }
      if (formData.floor !== undefined && formData.floor !== null) {
        if (formData.floor < -3 || formData.floor > 100) {
          newErrors.floor = "Số tầng hợp lệ từ -3 đến 100";
        }
      }
    }

    if (step === 2) {
      if (!formData.monthlyPrice || formData.monthlyPrice <= 0) {
        newErrors.monthlyPrice = "Vui lòng nhập giá thuê hợp lệ (> 0 VNĐ)";
      } else if (formData.monthlyPrice < 200_000) {
        newErrors.monthlyPrice = "Giá thuê tối thiểu từ 200.000 đ/tháng (vui lòng không nhập giá ảo)";
      } else if (formData.monthlyPrice > 100_000_000) {
        newErrors.monthlyPrice = "Giá thuê không được vượt quá 100.000.000 đ/tháng";
      }

      if (!formData.area || formData.area <= 0) {
        newErrors.area = "Vui lòng nhập diện tích phòng";
      } else if (formData.area < 5) {
        newErrors.area = "Diện tích phòng tối thiểu phải từ 5 m²";
      } else if (formData.area > 500) {
        newErrors.area = "Diện tích phòng trọ tối đa không quá 500 m²";
      }

      if (formData.deposit !== undefined && formData.deposit !== null) {
        if (formData.deposit < 0) {
          newErrors.deposit = "Tiền cọc không thể là số âm";
        } else if (formData.deposit > 200_000_000) {
          newErrors.deposit = "Tiền cọc không vượt quá 200.000.000 đ";
        }
      }

      if (formData.electricity !== undefined && formData.electricity !== null) {
        if (formData.electricity < 0) {
          newErrors.electricity = "Đơn giá điện không thể là số âm";
        } else if (formData.electricity > 20_000) {
          newErrors.electricity = "Đơn giá điện tối đa không quá 20.000 đ/kWh";
        }
      }

      if (formData.water !== undefined && formData.water !== null) {
        if (formData.water < 0) {
          newErrors.water = "Chi phí nước không thể là số âm";
        } else if (formData.water > 500_000) {
          newErrors.water = "Chi phí nước tối đa không quá 500.000 đ";
        }
      }

      if (formData.internet !== undefined && formData.internet !== null) {
        if (formData.internet < 0) {
          newErrors.internet = "Chi phí Internet không thể là số âm";
        } else if (formData.internet > 500_000) {
          newErrors.internet = "Chi phí Internet tối đa không quá 500.000 đ/tháng";
        }
      }
    }

    if (step === 3) {
      const bannedTitleWord = detectBannedWords(formData.title);
      if (bannedTitleWord) {
        newErrors.title = `Tiêu đề chứa từ ngữ không phù hợp với tiêu chuẩn cộng đồng ("${bannedTitleWord}").`;
      } else if (!formData.title.trim() || formData.title.length < 30) {
        newErrors.title = "Tiêu đề quá ngắn (tối thiểu 30 ký tự để thu hút người thuê)";
      }

      const bannedDescWord = detectBannedWords(formData.description);
      if (bannedDescWord) {
        newErrors.description = `Mô tả chứa từ ngữ không phù hợp với tiêu chuẩn cộng đồng ("${bannedDescWord}").`;
      } else if (!formData.description.trim() || formData.description.length < 30) {
        newErrors.description = "Mô tả chi tiết tối thiểu 30 ký tự";
      }

      if (formData.images.length === 0 && !formData.videoFile && !formData.videoUrl) {
        newErrors.images = "Vui lòng tải lên ít nhất 1 ảnh hoặc 1 video thực tế của căn phòng";
      } else if (formData.images.some((img) => img.isUploading)) {
        newErrors.images = "Hệ thống AI đang quét hình ảnh. Vui lòng đợi quét hoàn tất.";
        toast.warning("Hệ thống AI đang quét kiểm duyệt hình ảnh. Vui lòng đợi trong giây lát.");
      } else if (formData.isVideoUploading) {
        newErrors.images = "Hệ thống AI đang quét kiểm duyệt video. Vui lòng đợi quét hoàn tất.";
        toast.warning("Hệ thống AI đang quét kiểm duyệt video. Vui lòng đợi trong giây lát.");
      }
      if (!formData.contactName.trim()) {
        newErrors.contactName = "Vui lòng nhập họ tên người liên hệ";
      }
      if (!formData.contactPhone.trim()) {
        newErrors.contactPhone = "Vui lòng nhập số điện thoại liên hệ";
      } else if (!/^(0|\+84)(3|5|7|8|9)[0-9]{8}$/.test(formData.contactPhone.trim())) {
        newErrors.contactPhone = "Số điện thoại không đúng định dạng (VD: 0987654321)";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Next Step
  const nextStep = () => {
    if (validateStep(currentStep)) {
      const next = (currentStep + 1) as PostListingStep;
      setCurrentStep(next);
      setMaxAccessibleStep((prev) => (next > prev ? next : prev));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      toast.error("Vui lòng kiểm tra và điền đầy đủ các thông tin bắt buộc.");
    }
  };

  // Previous Step
  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as PostListingStep);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Step click navigation
  const goToStep = (step: PostListingStep) => {
    if (step <= maxAccessibleStep) {
      setCurrentStep(step);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Helper mapping category to backend roomType & rentalType
  const getRoomTypeAndRentalType = (cat: string) => {
    switch (cat) {
      case "CAN_HO_MINI":
        return { roomType: "STUDIO", rentalType: "PRIVATE" };
      case "KTX_SLEEPBOX":
        return { roomType: "SLEEPBOX", rentalType: "SHARED" };
      case "O_GHEP":
        return { roomType: "HOUSE", rentalType: "SHARED" };
      case "PHONG_TRO":
      default:
        return { roomType: "HOUSE", rentalType: "PRIVATE" };
    }
  };

  // Submit đăng tin
  const submitListing = async () => {
    if (!isAuthenticated || !user) {
      toast.error("Vui lòng đăng nhập tài khoản trước khi đăng tin.");
      return;
    }

    // Validate lại tất cả các bước
    if (!validateStep(1) || !validateStep(2) || !validateStep(3)) {
      toast.error("Thông tin bài đăng chưa hoàn tất. Vui lòng kiểm tra lại các trường có dấu *.");
      return;
    }

    // Kiểm tra trực tiếp các quy chuẩn AI nghiêm ngặt trước khi gửi lên máy chủ
    if (formData.monthlyPrice < 200_000 || formData.monthlyPrice > 100_000_000) {
      setCurrentStep(2);
      toast.error("Giá thuê phòng phải từ 200.000 đ đến 100.000.000 đ/tháng. Vui lòng kiểm tra lại số liệu.");
      return;
    }

    if (formData.area < 5 || formData.area > 500) {
      setCurrentStep(2);
      toast.error("Diện tích phòng phải từ 5 m² đến 500 m². Vui lòng kiểm tra lại.");
      return;
    }

    // Kiểm tra trực tiếp từ cấm trước khi gửi lên máy chủ
    const bannedTitle = detectBannedWords(formData.title);
    if (bannedTitle) {
      setCurrentStep(3);
      toast.error(`Tiêu đề chứa từ ngữ không phù hợp với tiêu chuẩn cộng đồng ("${bannedTitle}"). Vui lòng chỉnh sửa lại.`);
      return;
    }
    const bannedDesc = detectBannedWords(formData.description);
    if (bannedDesc) {
      setCurrentStep(3);
      toast.error(`Mô tả chi tiết chứa từ ngữ không phù hợp với tiêu chuẩn cộng đồng ("${bannedDesc}"). Vui lòng chỉnh sửa lại.`);
      return;
    }

    if (formData.images.length === 0) {
      toast.error("Vui lòng tải lên ít nhất 1 hình ảnh phòng trọ thực tế.");
      return;
    }

    setIsSubmitting(true);

    // ═══ EDIT MODE: Update existing listing ═══
    if (isEditMode && editListingId) {
      try {
        // Upload new images (if any added)
        const imagesToUpload = formData.images.filter((img) => img.file && !img.cloudinaryUrl);
        const uploadedMap = new Map<string, string>();

        // Upload ảnh và video SONG SONG (Parallel Execution) để tiết kiệm 50% thời gian
        let finalVideoUrl = formData.videoUrl;
        let finalVideoThumbnail = formData.videoThumbnail;

        const uploadImagesTask = async () => {
          if (imagesToUpload.length === 0) return;
          const files = imagesToUpload.map((img) => img.file as File);
          const uploadResults = await uploadImages(files, "tro-mate/listings");
          imagesToUpload.forEach((img, idx) => {
            if (uploadResults[idx]?.url) uploadedMap.set(img.id, uploadResults[idx].url);
          });
        };

        const uploadVideoTask = async () => {
          if (!formData.videoFile || finalVideoUrl) return;
          try {
            const videoRes = await uploadVideo(formData.videoFile, "tro-mate/videos");
            if (videoRes?.url) {
              finalVideoUrl = videoRes.url;
              finalVideoThumbnail = videoRes.thumbnailUrl;
            }
          } catch (videoErr: any) {
            const errMsg = videoErr?.message || "Tải video lên Cloudinary thất bại.";
            throw new Error(errMsg);
          }
        };

        await Promise.all([uploadImagesTask(), uploadVideoTask()]);

        const listingImages = formData.images
          .map((img, index) => {
            const finalUrl = uploadedMap.get(img.id) || img.cloudinaryUrl;
            if (finalUrl && !finalUrl.startsWith("blob:")) {
              return { imageUrl: finalUrl, isCover: img.isCover, sortOrder: index };
            }
            return null;
          })
          .filter(Boolean) as { imageUrl: string; isCover: boolean; sortOrder: number }[];

        if (!listingImages.some((img: any) => img?.isCover) && listingImages.length > 0) {
          (listingImages[0] as any).isCover = true;
        }

        // Update listing content
        const updatedListing = await updateListingApi({
          id: editListingId,
          body: {
            title: formData.title,
            description: formData.description,
            rentalPrice: formData.monthlyPrice,
            deposit: formData.deposit,
            electricityPrice: formData.electricity || undefined,
            waterPrice: formData.water || undefined,
            internetPrice: formData.internet || undefined,
            contactName: formData.contactName || undefined,
            contactPhone: formData.contactPhone || undefined,
            contactEmail: formData.contactEmail || undefined,
            // Cập nhật tọa độ GPS nếu user đã thay đổi (làm sạch tránh lỗi validation)
            coordinateLat:
              formData.coordinateLat != null && !isNaN(Number(formData.coordinateLat))
                ? Number(Number(formData.coordinateLat).toFixed(7))
                : undefined,
            coordinateLng:
              formData.coordinateLng != null && !isNaN(Number(formData.coordinateLng))
                ? Number(Number(formData.coordinateLng).toFixed(7))
                : undefined,
            videoUrl: finalVideoUrl || (existingListing?.videoUrl && !formData.videoPreviewUrl ? "" : undefined),
            videoThumbnail: finalVideoThumbnail || (existingListing?.videoThumbnail && !formData.videoPreviewUrl ? "" : undefined),
            images: listingImages,
          },
        }).unwrap();

        // Update room amenities if we have roomId
        if (existingListing?.roomId) {
          // Map amenity names → UUIDs
          const amenityIds = formData.amenities
            .map((name) => allAmenities.find((a) => a.name === name)?.id)
            .filter(Boolean) as string[];

          const { roomType, rentalType } = getRoomTypeAndRentalType(formData.category);

          await updateRoomApi({
            roomId: existingListing.roomId,
            body: {
              amenityIds,
              roomType,
              rentalType,
              area: formData.area,
            },
          }).unwrap();
        }

        // Nâng cấp VIP hoặc gia hạn thêm gói cùng cấp (trừ tiền ví + áp dụng voucher)
        const currentTier = existingListing?.vipTier || "NORMAL";
        const newTier = formData.selectedTier;
        const isUpgrading = newTier !== currentTier && newTier !== "NORMAL";
        const isRenewingSameTier = Boolean(formData.isRenewing) && newTier !== "NORMAL";

        if (isUpgrading || isRenewingSameTier) {
          await upgradeVipApi({
            id: editListingId,
            targetTier: newTier,
            durationDays: formData.durationDays || 30,
            voucherCode: formData.voucher?.code || undefined,
          }).unwrap();
          // Cập nhật số dư ví trên header & context sau khi thanh toán
          await refreshWallet();
        }

        const returnedEdit = (updatedListing as any)?.data || updatedListing;
        const effectiveEditStatus = returnedEdit?.status || existingListing?.status || "PUBLISHED";
        const effectiveEditRejectionReason = returnedEdit?.rejectionReason || (existingListing as any)?.rejectionReason || null;
        const effectiveEditAiScore = returnedEdit?.aiTrustScore ?? (existingListing as any)?.aiTrustScore ?? null;

        setSuccessListing({
          id: editListingId,
          title: formData.title,
          tier: formData.selectedTier,
          address: `${formData.street}, ${formData.ward}, ${formData.district}, ${formData.province}`,
          status: effectiveEditStatus,
          rejectionReason: effectiveEditRejectionReason,
          aiTrustScore: effectiveEditAiScore,
        });

        if (effectiveEditStatus === "REJECTED") {
          toast.error(`Bài đăng bị AI từ chối: ${effectiveEditRejectionReason || "Nội dung vi phạm tiêu chuẩn cộng đồng"}`);
        } else if (effectiveEditStatus === "PENDING") {
          toast.info("Đã lưu chỉnh sửa. Tin đang chờ quản trị viên duyệt trước khi hiển thị lại.");
        } else {
          toast.success("Cập nhật tin đăng và xuất bản thành công!");
        }
      } catch (err: any) {
        console.error("Edit listing error:", err);
        const errMsg = err?.data?.message || err?.message || "Có lỗi xảy ra khi cập nhật tin.";
        toast.error(Array.isArray(errMsg) ? errMsg.join(", ") : errMsg);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // ═══ CREATE MODE: Create new listing ═══
    try {
      let targetPropertyId = formData.selectedPropertyId;

      // 1. Giải quyết toà nhà (Property)
      if (formData.propertyMode === "NEW_PROPERTY" || !targetPropertyId) {
        try {
          const newProp = await createProperty({
            name: formData.newPropertyName || "Nhà trọ Trọ Mate",
            address: formData.street || "Địa chỉ cập nhật",
            ward: formData.ward || "Phường 1",
            district: formData.district || "Quận Tân Phú",
            province: formData.province || "TP. Hồ Chí Minh",
            latitude: formData.coordinateLat ?? 10.7769,
            longitude: formData.coordinateLng ?? 106.7009,
          }).unwrap();
          targetPropertyId = newProp.id;
        } catch (propErr: any) {
          const errMsg = propErr?.data?.message || propErr?.message || "Không thể khởi tạo toà nhà mới trên hệ thống.";
          throw new Error(Array.isArray(errMsg) ? errMsg.join(", ") : errMsg);
        }
      }

      if (!targetPropertyId) {
        throw new Error("Chưa xác định được toà nhà/cơ sở nhà trọ. Vui lòng chọn hoặc tạo mới.");
      }

      // 2. Giải quyết phòng (Room)
      let targetRoomId = formData.selectedRoomId;

      // Tiện ích người dùng đã chọn ở Bước 2, đổi từ tên sang ID để lưu vào phòng
      const selectedAmenityIds = formData.amenities
        .map((name) => allAmenities.find((a) => a.name === name)?.id)
        .filter(Boolean) as string[];
      let roomCreatedWithAmenities = false;

      if (!targetRoomId) {
        // Kiểm tra xem phòng số này đã tồn tại trong toà nhà chưa
        const latestProperties = await refetchProperties();
        const existingProp = (latestProperties.data || userProperties).find((p) => p.id === targetPropertyId);
        const matchedRoom = existingProp?.rooms?.find(
          (r) => r.roomNumber.toLowerCase().trim() === (formData.roomNumber || "101").toLowerCase().trim()
        );

        if (matchedRoom) {
          targetRoomId = matchedRoom.id;
        } else {
          const { roomType, rentalType } = getRoomTypeAndRentalType(formData.category);
          try {
            const newRoom = await createRoom({
              propertyId: targetPropertyId,
              body: {
                roomNumber: formData.roomNumber || "101",
                floor: formData.floor || 1,
                area: formData.area || 25,
                maxOccupants: 2,
                roomType,
                rentalType,
                amenityIds: selectedAmenityIds,
              },
            }).unwrap();
            targetRoomId = newRoom?.id || newRoom?.data?.id;
            roomCreatedWithAmenities = true;
          } catch (roomErr: any) {
            const errMsg = roomErr?.data?.message || roomErr?.message || "Không thể tạo phòng trọ trong toà nhà.";
            throw new Error(Array.isArray(errMsg) ? errMsg.join(", ") : errMsg);
          }
        }
      }

      if (!targetRoomId) {
        throw new Error("Không thể liên kết phòng trọ. Vui lòng kiểm tra lại thông tin phòng.");
      }

      // Đăng tin cho phòng đã có sẵn: lưu lại tiện ích vừa chọn để trang chi tiết và bộ lọc
      // tiện ích phản ánh đúng những gì chủ trọ đã tick.
      if (!roomCreatedWithAmenities) {
        try {
          await updateRoomApi({
            roomId: targetRoomId,
            body: { amenityIds: selectedAmenityIds },
          }).unwrap();
        } catch (amenityErr: any) {
          const errMsg = amenityErr?.data?.message || amenityErr?.message || "Không thể lưu tiện ích của phòng.";
          throw new Error(Array.isArray(errMsg) ? errMsg.join(", ") : errMsg);
        }
      }

      // 3. Chuẩn bị upload ảnh và video SONG SONG (Parallel Execution) để tối đa hoá tốc độ
      const imagesToUpload = formData.images.filter((img) => img.file && !img.cloudinaryUrl);
      const uploadedMap = new Map<string, string>();

      const uploadImagesTask = async () => {
        if (imagesToUpload.length === 0) return;
        try {
          const files = imagesToUpload.map((img) => img.file as File);
          const uploadResults = await uploadImages(files, "tro-mate/listings");

          if (!uploadResults || uploadResults.length === 0) {
            throw new Error("Không nhận được kết quả từ máy chủ tải ảnh Cloudinary.");
          }

          imagesToUpload.forEach((img, idx) => {
            if (uploadResults[idx]?.url) {
              uploadedMap.set(img.id, uploadResults[idx].url);
            }
          });
        } catch (uploadErr: any) {
          const errMsg = uploadErr?.message || "Tải ảnh lên Cloudinary thất bại. Vui lòng kiểm tra lại kết nối mạng.";
          throw new Error(errMsg);
        }
      };

      let finalVideoUrl = formData.videoUrl;
      let finalVideoThumbnail = formData.videoThumbnail;

      const uploadVideoTask = async () => {
        if (!formData.videoFile || finalVideoUrl) return;
        try {
          const videoRes = await uploadVideo(formData.videoFile, "tro-mate/videos");
          if (videoRes?.url) {
            finalVideoUrl = videoRes.url;
            finalVideoThumbnail = videoRes.thumbnailUrl;
          }
        } catch (videoErr: any) {
          const errMsg = videoErr?.message || "Tải video lên Cloudinary thất bại.";
          throw new Error(errMsg);
        }
      };

      // Tải lên đồng thời cả ảnh và video
      await Promise.all([uploadImagesTask(), uploadVideoTask()]);

      // Đảm bảo URL gửi lên Backend là Cloudinary URL thực tế, tuyệt đối không dùng blob URL
      const listingImages: { imageUrl: string; isCover: boolean; sortOrder: number }[] = [];
      formData.images.forEach((img, index) => {
        const finalUrl = uploadedMap.get(img.id) || img.cloudinaryUrl;
        if (finalUrl && !finalUrl.startsWith("blob:")) {
          listingImages.push({
            imageUrl: finalUrl,
            isCover: img.isCover,
            sortOrder: index,
          });
        }
      });

      if (listingImages.length === 0 && !finalVideoUrl) {
        throw new Error("Vui lòng tải lên ít nhất 1 ảnh hoặc 1 video phòng trọ hợp lệ trước khi hoàn tất đăng tin.");
      }

      // Nếu chỉ tải video mà không có ảnh, lấy thumbnail video làm ảnh bìa chính
      if (listingImages.length === 0 && finalVideoUrl) {
        const coverThumb = finalVideoThumbnail || finalVideoUrl.replace(/\.[^/.]+$/, '.jpg');
        listingImages.push({
          imageUrl: coverThumb,
          isCover: true,
          sortOrder: 0,
        });
      }

      // Đảm bảo có ít nhất 1 ảnh bìa
      if (listingImages.length > 0 && !listingImages.some((img) => img.isCover)) {
        listingImages[0].isCover = true;
      }

      // 4. Gửi request tạo Listing lên Backend
      const isVip = formData.selectedTier === "VIP_DIAMOND" || formData.selectedTier === "VIP_GOLD";
      let createdListing: any;

      try {
        createdListing = await createListing({
          roomId: targetRoomId,
          title: formData.title,
          description: formData.description,
          rentalPrice: formData.monthlyPrice,
          deposit: formData.deposit,
          availableFrom: new Date(formData.startDate || Date.now()).toISOString(),
          vipTier: formData.selectedTier,
          packageCode: formData.selectedTier,
          durationDays: formData.durationDays,
          voucherCode: formData.voucher?.code || undefined,
          electricityPrice: formData.electricity || undefined,
          waterPrice: formData.water || undefined,
          internetPrice: formData.internet || undefined,
          contactName: formData.contactName || undefined,
          contactPhone: formData.contactPhone || undefined,
          contactEmail: formData.contactEmail || undefined,
          // Tọa độ GPS chính xác — làm sạch giá trị số chuẩn float
          coordinateLat:
            formData.coordinateLat != null && !isNaN(Number(formData.coordinateLat))
              ? Number(Number(formData.coordinateLat).toFixed(7))
              : undefined,
          coordinateLng:
            formData.coordinateLng != null && !isNaN(Number(formData.coordinateLng))
              ? Number(Number(formData.coordinateLng).toFixed(7))
              : undefined,
          videoUrl: finalVideoUrl || undefined,
          videoThumbnail: finalVideoThumbnail || undefined,
          images: listingImages,
        }).unwrap();
      } catch (listingErr: any) {
        const errMsg = listingErr?.data?.message || listingErr?.message || "Không thể xuất bản tin đăng lên hệ thống.";
        throw new Error(Array.isArray(errMsg) ? errMsg.join(", ") : errMsg);
      }

      const realListingId = createdListing?.id || createdListing?.data?.id;
      if (!realListingId) {
        throw new Error("Hệ thống không nhận diện được mã bài đăng vừa tạo. Vui lòng thử lại.");
      }

      // Refresh wallet balance if VIP tier was purchased
      if (formData.selectedTier !== "NORMAL") {
        await refreshWallet();
      }

      const returnedItem = createdListing?.data || createdListing;
      const effectiveStatus = returnedItem?.status || "PUBLISHED";
      const effectiveRejectionReason = returnedItem?.rejectionReason || null;
      const effectiveAiScore = returnedItem?.aiTrustScore ?? null;

      // 5. Mở modal thông báo kết quả với UUID và trạng thái thực tế từ Database / AI
      setSuccessListing({
        id: realListingId,
        title: formData.title,
        tier: formData.selectedTier,
        address: `${formData.street}, ${formData.ward}, ${formData.district}, ${formData.province}`,
        status: effectiveStatus,
        rejectionReason: effectiveRejectionReason,
        aiTrustScore: effectiveAiScore,
        vipDeferred: Boolean(returnedItem?._moderation?.vipDeferred),
      });

      // 6. Cập nhật ngay lập tức state đếm tin của user để Header phản hồi tức thì nếu không bị từ chối
      if (!isEditMode && effectiveStatus !== "REJECTED") {
        const newCount = (user?.listingCount || 0) + 1;
        updateProfile({
          hasActiveListing: true,
          listingCount: newCount,
          isLandlord: user?.isLandlord || newCount >= 2,
        });
      }

      if (effectiveStatus === "REJECTED") {
        toast.error(`Bài đăng bị AI từ chối: ${effectiveRejectionReason || "Nội dung bài đăng không đáp ứng tiêu chuẩn kiểm duyệt."}`);
      } else if (effectiveStatus === "PENDING") {
        toast.info("Tin đăng đã được lưu và đang chờ quản trị viên duyệt.");
      } else {
        toast.success("Đăng tin phòng trọ thành công và đã xuất bản trực tiếp!");
      }
    } catch (err: any) {
      console.error("Submit listing error:", err);
      const message =
        (Array.isArray(err?.data?.message) && err.data.message.join(", ")) ||
        (typeof err?.data?.message === "string" && err.data.message) ||
        (typeof err?.data?.error === "string" && err.data.error) ||
        (typeof err?.error === "string" && err.error) ||
        err?.message ||
        "Có lỗi xảy ra trong quá trình đăng tin. Vui lòng thử lại sau ít phút.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Reset form
  const resetForm = () => {
    setFormData(INITIAL_FORM_DATA);
    setCurrentStep(1);
    setMaxAccessibleStep(1);
    setErrors({});
    setSuccessListing(null);
  };

  return {
    formData,
    currentStep,
    maxAccessibleStep,
    errors,
    isSubmitting,
    isEditMode,
    editListingId,
    existingListing,
    successListing,
    userProperties,
    isLoadingProperties,
    updateFormField,
    nextStep,
    prevStep,
    goToStep,
    submitListing,
    resetForm,
    closeSuccessModal: () => setSuccessListing(null),
  };
}
