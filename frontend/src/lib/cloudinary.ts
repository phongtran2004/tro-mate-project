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

export interface UploadVideoResult extends UploadResult {
  thumbnailUrl: string;
  duration?: number;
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

// ===== Helper: Lấy access token hợp lệ từ localStorage và tự động refresh nếu hết hạn =====

function isTokenExpired(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const payload = JSON.parse(atob(parts[1]));
    if (!payload.exp) return false;
    // Hết hạn nếu thời gian hiện tại >= thời hạn - 30 giây (buffer)
    return Date.now() >= (payload.exp - 30) * 1000;
  } catch {
    return false;
  }
}

async function getValidAccessToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;

  let token =
    localStorage.getItem('tromate_access_token') ||
    localStorage.getItem('accessToken');

  const refreshToken = localStorage.getItem('tromate_refresh_token');

  // Nếu token đã hết hạn và có refreshToken, tự động gọi API /auth/refresh
  if ((!token || isTokenExpired(token)) && refreshToken) {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      if (res.ok) {
        const data = await res.json();
        const payload = data.data || data;
        if (payload?.accessToken) {
          token = payload.accessToken;
          localStorage.setItem('tromate_access_token', payload.accessToken);
          if (payload.refreshToken) {
            localStorage.setItem('tromate_refresh_token', payload.refreshToken);
          }
        }
      }
    } catch (e) {
      console.warn('Làm mới phiên đăng nhập thất bại:', e);
    }
  }

  return token;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const token = await getValidAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ===== Client-side Image Compression =====

/**
 * Nén và resize ảnh trực tiếp trên trình duyệt bằng Canvas trước khi gửi lên server.
 * Giúp giảm 80-95% dung lượng mạng (ví dụ từ 6MB xuống ~250KB) giúp tốc độ đăng tin siêu nhanh.
 */
export async function compressImageClient(
  file: File,
  maxWidth = 1280,
  maxHeight = 1280,
  quality = 0.8
): Promise<File> {
  if (typeof window === 'undefined') return file;
  // Bỏ qua nếu không phải raster image hoặc dung lượng đã rất nhẹ (< 150KB)
  if (!file.type.startsWith('image/') || file.type.includes('svg') || file.size < 150 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return resolve(file);
        }

        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size >= file.size) {
              return resolve(file);
            }
            const cleanName = file.name.replace(/\.[^/.]+$/, '') + '.jpg';
            const compressedFile = new File([blob], cleanName, {
              type: 'image/jpeg',
              lastModified: Date.now(),
            });
            resolve(compressedFile);
          },
          'image/jpeg',
          quality
        );
      };
      img.onerror = () => resolve(file);
      img.src = e.target?.result as string;
    };
    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}

// ===== Upload Functions =====

/**
 * Upload 1 ảnh lên Cloudinary qua backend (có tự động nén tối ưu trước khi gửi).
 *
 * @param file - File object từ input[type=file]
 * @param folder - Folder trên Cloudinary (default: 'tro-mate/listings')
 * @returns { url, publicId }
 */
export async function uploadImage(
  file: File,
  folder?: string,
): Promise<UploadResult> {
  const optimizedFile = await compressImageClient(file);
  const formData = new FormData();
  formData.append('file', optimizedFile);

  const headers = await getAuthHeaders();
  const queryParams = folder ? `?folder=${encodeURIComponent(folder)}` : '';
  const response = await fetch(`${API_BASE}/upload${queryParams}`, {
    method: 'POST',
    headers,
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
 * Upload nhiều ảnh cùng lúc song song (có tự động nén tối ưu tất cả ảnh).
 *
 * @param files - Mảng File objects
 * @param folder - Folder trên Cloudinary
 * @returns Mảng { url, publicId }
 */
export async function uploadImages(
  files: File[],
  folder?: string,
): Promise<UploadResult[]> {
  // Nén song song toàn bộ ảnh trước khi upload
  const optimizedFiles = await Promise.all(
    files.map((file) => compressImageClient(file))
  );

  const formData = new FormData();
  optimizedFiles.forEach((file) => formData.append('files', file));

  const headers = await getAuthHeaders();
  const queryParams = folder ? `?folder=${encodeURIComponent(folder)}` : '';
  const response = await fetch(`${API_BASE}/upload/multiple${queryParams}`, {
    method: 'POST',
    headers,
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
  const headers = await getAuthHeaders();
  const response = await fetch(
    `${API_BASE}/upload?publicId=${encodeURIComponent(publicId)}`,
    {
      method: 'DELETE',
      headers,
    },
  );

  if (!response.ok && response.status !== 204) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || `Delete failed: ${response.status}`);
  }
}

/**
 * Upload 1 video tour lên Cloudinary qua backend có hỗ trợ theo dõi tiến trình (progress).
 *
 * @param file - File video object từ input[type=file]
 * @param folder - Folder trên Cloudinary (default: 'tro-mate/videos')
 * @param onProgress - Callback nhận phần trăm tải lên (0 - 100)
 */
export async function uploadVideo(
  file: File,
  folder = 'tro-mate/videos',
  onProgress?: (percent: number) => void,
): Promise<UploadVideoResult> {
  const headers = await getAuthHeaders();

  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);

    const queryParams = folder ? `?folder=${encodeURIComponent(folder)}` : '';
    const xhr = new XMLHttpRequest();

    xhr.open('POST', `${API_BASE}/upload/video${queryParams}`);

    for (const [key, value] of Object.entries(headers)) {
      xhr.setRequestHeader(key, value);
    }

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const percent = Math.round((event.loaded / event.total) * 100);
          onProgress(percent);
        }
      };
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const res = JSON.parse(xhr.responseText);
          resolve(res.data || res);
        } catch (e) {
          reject(new Error('Phản hồi từ server không hợp lệ'));
        }
      } else {
        try {
          const errRes = JSON.parse(xhr.responseText);
          reject(new Error(errRes.message || `Upload video thất bại (${xhr.status})`));
        } catch {
          reject(new Error(`Upload video thất bại (${xhr.status})`));
        }
      }
    };

    xhr.onerror = () => {
      reject(new Error('Lỗi kết nối mạng khi tải video lên'));
    };

    xhr.send(formData);
  });
}

/**
 * Xóa 1 video khỏi Cloudinary.
 *
 * @param publicId - Cloudinary public ID của video
 */
export async function deleteVideo(publicId: string): Promise<void> {
  const headers = await getAuthHeaders();
  const queryParams = `?publicId=${encodeURIComponent(publicId)}`;
  const response = await fetch(`${API_BASE}/upload/video${queryParams}`, {
    method: 'DELETE',
    headers,
  });

  if (!response.ok && response.status !== 204 && response.status !== 404) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || `Xóa video thất bại: ${response.status}`);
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
