/**
 * Cloudinary Helper Functions
 *
 * Module này cung cấp các hàm tiện ích để tương tác với Cloudinary
 * thông qua backend API.
 *
 * ## Kiến trúc:
 * Frontend KHÔNG giao tiếp trực tiếp với Cloudinary.
 * Mọi upload/xóa đều đi qua Backend → Cloudinary (signed upload).
 *
 * ## Cách sử dụng:
 *
 * ```tsx
 * import { uploadImage, uploadImages, deleteImage, getOptimizedUrl } from '@/lib/cloudinary';
 *
 * // Upload 1 ảnh
 * const { url, publicId } = await uploadImage(file);
 *
 * // Upload nhiều ảnh
 * const images = await uploadImages(files, 'tro-mate/avatars');
 *
 * // Xóa ảnh
 * await deleteImage(publicId);
 *
 * // Tạo URL đã optimize
 * const thumbUrl = getOptimizedUrl(url, { width: 400, height: 300 });
 * ```
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

// ===== Types =====

export interface UploadResult {
  /** URL public của ảnh trên Cloudinary CDN */
  url: string;
  /** Cloudinary public ID — cần lưu lại để xóa ảnh sau này */
  publicId: string;
}

export interface OptimizeOptions {
  /** Chiều rộng (pixels) */
  width?: number;
  /** Chiều cao (pixels) */
  height?: number;
  /** Chế độ crop: 'fill' (mặc định), 'fit', 'scale', 'thumb' */
  crop?: 'fill' | 'fit' | 'scale' | 'thumb' | 'auto';
  /** Chất lượng: 'auto' (mặc định), hoặc số từ 1-100 */
  quality?: 'auto' | number;
  /** Format: 'auto' (mặc định), 'webp', 'avif', 'jpg', 'png' */
  format?: 'auto' | 'webp' | 'avif' | 'jpg' | 'png';
  /** Độ blur (0-2000). Hữu ích cho placeholder */
  blur?: number;
  /** Gravity cho crop: 'auto' (smart crop), 'face', 'center' */
  gravity?: 'auto' | 'face' | 'center';
}

// ===== Helper: Lấy access token từ localStorage =====

function getAuthHeaders(): HeadersInit {
  if (typeof window === 'undefined') return {};
  const token =
    localStorage.getItem('accessToken') ||
    localStorage.getItem('tromate_access_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ===== Upload Functions =====

/**
 * Upload 1 ảnh lên Cloudinary qua backend.
 *
 * @param file - File object từ input[type=file]
 * @param folder - Folder trên Cloudinary (default: 'tro-mate/listings')
 * @returns { url, publicId }
 *
 * @example
 * ```tsx
 * const fileInput = document.querySelector('input[type=file]');
 * const file = fileInput.files[0];
 * const { url, publicId } = await uploadImage(file, 'tro-mate/avatars');
 * ```
 */
export async function uploadImage(
  file: File,
  folder?: string,
): Promise<UploadResult> {
  const formData = new FormData();
  formData.append('file', file);

  const queryParams = folder ? `?folder=${encodeURIComponent(folder)}` : '';
  const response = await fetch(`${API_BASE}/upload${queryParams}`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || `Upload failed: ${response.status}`);
  }

  const resData = await response.json();
  return resData.data || resData;
}

/**
 * Upload nhiều ảnh cùng lúc (tối đa 10).
 *
 * @param files - Mảng File objects
 * @param folder - Folder trên Cloudinary
 * @returns Mảng { url, publicId }
 *
 * @example
 * ```tsx
 * const fileInput = document.querySelector('input[type=file]');
 * const files = Array.from(fileInput.files);
 * const images = await uploadImages(files);
 * ```
 */
export async function uploadImages(
  files: File[],
  folder?: string,
): Promise<UploadResult[]> {
  const formData = new FormData();
  files.forEach((file) => formData.append('files', file));

  const queryParams = folder ? `?folder=${encodeURIComponent(folder)}` : '';
  const response = await fetch(`${API_BASE}/upload/multiple${queryParams}`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || `Upload failed: ${response.status}`);
  }

  const resData = await response.json();
  const payload = resData.data || resData;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.images)) return payload.images;
  return [];
}

/**
 * Xóa 1 ảnh khỏi Cloudinary.
 *
 * @param publicId - Cloudinary public ID (ví dụ: 'tro-mate/listings/abc123')
 *
 * @example
 * ```tsx
 * await deleteImage('tro-mate/listings/abc123');
 * ```
 */
export async function deleteImage(publicId: string): Promise<void> {
  const response = await fetch(
    `${API_BASE}/upload?publicId=${encodeURIComponent(publicId)}`,
    {
      method: 'DELETE',
      headers: getAuthHeaders(),
    },
  );

  if (!response.ok && response.status !== 204) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || `Delete failed: ${response.status}`);
  }
}

// ===== Image Optimization =====

/**
 * Tạo URL Cloudinary đã optimize từ URL gốc.
 *
 * Cloudinary cho phép transform ảnh on-the-fly bằng cách chèn
 * transformation parameters vào URL.
 *
 * URL gốc:    https://res.cloudinary.com/demo/image/upload/v1/folder/image.jpg
 * URL tối ưu: https://res.cloudinary.com/demo/image/upload/w_400,h_300,c_fill,q_auto,f_auto/v1/folder/image.jpg
 *
 * @param url - URL gốc từ Cloudinary
 * @param options - Tùy chọn transform
 * @returns URL đã thêm transformation
 *
 * @example
 * ```tsx
 * // Thumbnail 400x300
 * const thumb = getOptimizedUrl(url, { width: 400, height: 300 });
 *
 * // Blur placeholder cho lazy loading
 * const blur = getOptimizedUrl(url, { width: 20, blur: 1000, quality: 'auto' });
 *
 * // Avatar tròn 80x80
 * const avatar = getOptimizedUrl(url, { width: 80, height: 80, crop: 'thumb', gravity: 'face' });
 * ```
 */
export function getOptimizedUrl(url: string, options: OptimizeOptions = {}): string {
  // Chỉ transform URL Cloudinary — nếu không phải thì trả nguyên
  if (!url.includes('res.cloudinary.com')) {
    return url;
  }

  const transforms: string[] = [];

  if (options.width) transforms.push(`w_${options.width}`);
  if (options.height) transforms.push(`h_${options.height}`);
  if (options.crop) transforms.push(`c_${options.crop}`);
  if (options.gravity) transforms.push(`g_${options.gravity}`);
  if (options.quality) transforms.push(`q_${options.quality}`);
  if (options.format) transforms.push(`f_${options.format}`);
  if (options.blur) transforms.push(`e_blur:${options.blur}`);

  // Nếu không có transform nào, mặc định auto quality + format
  if (transforms.length === 0) {
    transforms.push('q_auto', 'f_auto');
  }

  const transformStr = transforms.join(',');

  // Chèn transformation vào sau "/upload/"
  return url.replace('/upload/', `/upload/${transformStr}/`);
}
