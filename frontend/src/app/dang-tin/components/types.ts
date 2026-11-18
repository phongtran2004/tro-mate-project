import { RoomCategory, VIPTier } from "@/types/listing";
import { VoucherItem } from "@/components/common/VoucherModal";

export type PostListingStep = 1 | 2 | 3 | 4;

export interface UploadedImageItem {
  id: string;
  file?: File;
  previewUrl: string;
  isCover: boolean;
  isUploading?: boolean;
  isUploaded?: boolean;
  cloudinaryUrl?: string;
  publicId?: string;
  error?: string;
}

export interface PostListingFormData {
  // Step 1: Vị trí & Nhà trọ
  propertyMode: "EXISTING_PROPERTY" | "NEW_PROPERTY";
  selectedPropertyId: string;
  selectedRoomId: string;
  newPropertyName: string;
  category: RoomCategory;
  province: string;
  district: string;
  ward: string;
  street: string;
  roomNumber: string;
  floor: number;
  /** Tọa độ GPS chính xác — optional, bỏ trống nếu chưa gắn vị trí */
  coordinateLat: number | null;
  coordinateLng: number | null;

  // Step 2: Giá & Tiện ích
  monthlyPrice: number;
  deposit: number;
  electricity: number;
  water: number;
  internet: number;
  area: number;
  amenities: string[];

  // Step 3: Nội dung & Hình ảnh & Video Tour
  title: string;
  description: string;
  images: UploadedImageItem[];
  videoFile?: File | null;
  videoPreviewUrl?: string | null;
  videoUrl?: string | null;
  videoThumbnail?: string | null;
  videoPublicId?: string | null;
  isVideoUploading?: boolean;
  videoUploadProgress?: number;
  contactName: string;
  contactPhone: string;
  contactEmail: string;

  // Step 4: Gói tin & Thanh toán
  selectedTier: VIPTier;
  durationDays: number;
  startDate: string;
  voucher: VoucherItem | null;
  /** Trong chế độ chỉnh sửa tin: đánh dấu người dùng muốn gia hạn thêm gói cùng cấp */
  isRenewing?: boolean;
}

export interface FormErrors {
  [key: string]: string | undefined;
}
