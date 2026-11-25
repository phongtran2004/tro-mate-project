import { RentalType, RoomType } from '@prisma/client';
import type { CalendarDay, ViewingTime } from './viewing-time';

export type CopilotIntent =
  | 'SEARCH'
  | 'COMPARE'
  | 'BOOK_VIEWING'
  | 'CANCEL_VIEWING'
  | 'FAQ'
  | 'ADVICE'
  | 'ACCOUNT'
  | 'GREETING'
  | 'OUT_OF_SCOPE';

export type SortOrder =
  | 'RELEVANCE'
  | 'PRICE_ASC'
  | 'PRICE_DESC'
  | 'NEWEST'
  | 'NEAREST'
  | 'AREA_DESC';

/** Điều kiện không có trong danh mục tiện ích, được đọc từ nội dung tin đăng. */
export type PolicyKey = 'PET' | 'FREE_HOURS' | 'NO_OWNER' | 'FURNISHED';

export type RelativeChange = 'CHEAPER' | 'PRICIER' | 'LARGER' | 'CLOSER';

export interface GeoAnchor {
  /** Tên hiển thị cho người dùng, ví dụ "ĐH Công nghiệp TP.HCM (IUH)" hoặc "vị trí của bạn". */
  name: string;
  latitude: number;
  longitude: number;
  radiusKm: number;
  kind: 'LANDMARK' | 'USER';
}

/**
 * Toàn bộ điều kiện tìm phòng đã được chuẩn hóa. Mọi giá trị ở đây đều đã được đối chiếu với dữ liệu
 * thật (tên khu vực có trong hệ thống, tên tiện ích có trong danh mục), không còn là văn bản tự do.
 */
export interface SearchSlots {
  province?: string;
  district?: string;
  anchor?: GeoAnchor;
  /** Cụm từ tìm trong tiêu đề, địa chỉ, mô tả khi địa danh người dùng nêu không có toạ độ. */
  keyword?: string;
  minPrice?: number;
  maxPrice?: number;
  minArea?: number;
  maxArea?: number;
  roomTypes: RoomType[];
  rentalType?: RentalType;
  occupants?: number;
  /** Mã nhóm tiện ích (xem AMENITY_GROUPS). */
  amenities: string[];
  policies: PolicyKey[];
  sort: SortOrder;
}

export const EMPTY_SLOTS: SearchSlots = {
  roomTypes: [],
  amenities: [],
  policies: [],
  sort: 'RELEVANCE',
};

export type SlotName =
  | 'location'
  | 'price'
  | 'area'
  | 'roomTypes'
  | 'rentalType'
  | 'occupants'
  | 'policies'
  | `amenity:${string}`
  | `policy:${PolicyKey}`;

/** Những gì hệ thống hiểu được từ MỘT câu của người dùng, trước khi ghép với ngữ cảnh hội thoại. */
export interface Understanding {
  intent: CopilotIntent;
  /** Câu này bổ sung cho lượt tìm trước (true) hay bắt đầu một lượt tìm mới (false). */
  isFollowUp: boolean;
  slots: Partial<SearchSlots>;
  /** Người dùng muốn tìm quanh vị trí hiện tại của họ. */
  nearUser: boolean;
  /** Địa danh người dùng nêu nhưng hệ thống không có dữ liệu. */
  unknownLocation?: string;
  relative?: RelativeChange;
  remove: SlotName[];
  /** Số thứ tự (từ 1) của các phòng đã gợi ý mà người dùng nhắc tới. */
  roomRefs: number[];
  accountTopic?: 'WALLET' | 'APPOINTMENTS';
  /** Ngày giờ hẹn xem phòng đọc được trong câu (chỉ có ý nghĩa với ý định đặt lịch). */
  viewingTime?: ViewingTime;
  /** Nguồn hiểu câu hỏi, phục vụ đo lường. */
  source: 'LLM' | 'RULES';
}

export interface ShownListing {
  id: string;
  title: string;
  rentalPrice: number;
  area: number;
}

/** Yêu cầu đặt lịch đang soạn dở: đã biết phòng (và có thể cả ngày), còn chờ người dùng nêu giờ. */
export interface PendingBooking {
  listingId: string;
  index: number;
  day?: CalendarDay;
}

export interface ConversationState {
  slots: SearchSlots;
  shown: ShownListing[];
  pendingBooking?: PendingBooking;
  updatedAt: number;
}
