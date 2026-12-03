export interface AIChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  timestamp: string;
  suggestedListings?: string[]; // IDs of room listings
  suggestedListingItems?: Array<{
    id: string;
    title: string;
    rentalPrice: number;
    area?: number;
    address: string;
    imageUrl?: string | null;
    vipTier: string;
    isVerified?: boolean;
    /** Khoảng cách tới mốc người dùng nêu (km). */
    distanceKm?: number;
    /** Với phòng gần đúng: điều kiện duy nhất mà phòng không đạt. */
    matchNote?: string;
    /** Khoảng cách từ vị trí hiện tại của người dùng (km), khi trình duyệt cho phép lấy vị trí. */
    distanceFromUserKm?: number;
    /** Cảnh báo hiển thị ngay dưới phòng (ví dụ: phòng cách xa vị trí hiện tại). */
    warnings?: string[];
    /** So với mặt bằng giá/m² của các phòng tương tự: rẻ hơn / ngang / cao hơn (ngưỡng ±10%). */
    marketVerdict?: "CHEAP" | "FAIR" | "PRICEY";
    /** Chênh lệch so với mặt bằng, theo phần trăm (âm là rẻ hơn). */
    marketDeltaPct?: number;
    /** Câu giải thích đầy đủ, hiện khi rê chuột lên huy hiệu. */
    marketNote?: string;
  }>;
  /** Mức độ chắc chắn của câu trả lời, 0..1, kèm diễn giải ngắn. */
  confidence?: { score: number; label: string; reason?: string };
  /** Các bước trợ lý tự gọi công cụ cho yêu cầu nhiều bước. */
  agentTrace?: import("@/components/ai/AgentTrace").AgentTraceStep[];
  /** Các điều kiện trợ lý đang áp dụng cho lượt tìm này. */
  appliedFilters?: string[];
  totalMatches?: number;
  viewAllUrl?: string;
  actions?: Array<{
    label: string;
    actionType: 'NAVIGATE' | 'OPEN_GPS' | 'LOGIN' | 'REGISTER' | 'DEPOSIT' | 'BOOK_APPOINTMENT' | 'CALL' | 'ZALO' | 'OPEN_MODAL';
    url?: string;
    icon?: string;
    metadata?: Record<string, any>;
  }>;
  quickReplies?: string[];
}

export const AI_INITIAL_MESSAGES: AIChatMessage[] = [
  {
    id: "msg-welcome",
    sender: "ai",
    text: "Xin chào bạn! Mình là Trợ lý AI Trọ Mate 🤖. Bạn đang cần tìm phòng trọ tại khu vực nào, tầm giá bao nhiêu hoặc cần hỏi kinh nghiệm thuê trọ, mình sẵn sàng hỗ trợ ngay!",
    timestamp: new Date().toISOString(),
    quickReplies: [
      "Tìm phòng gần tôi",
      "Phòng gần IUH dưới 3 triệu có máy lạnh",
      "Kinh nghiệm đặt cọc an toàn",
      "Trợ lý làm được gì"
    ]
  }
];

/** Thông tin chủ trọ đã nhập, dùng để ghép mẫu tin dự phòng. Trường nào trống thì mẫu bỏ qua. */
export interface ListingTemplateInput {
  address: string;
  area?: number;
  price?: string;
  roomType?: string;
  amenities?: string[];
}

/**
 * Mẫu tiêu đề & mô tả dự phòng khi không gọi được AI. Chỉ ghép từ thông tin chủ trọ đã nhập,
 * không viết sẵn tiện ích, giờ giấc hay địa điểm lân cận mà chủ trọ không khai.
 */
export const AI_SAMPLE_TEMPLATES = {
  professional: (roomData: ListingTemplateInput) => {
    const roomLabel = (roomData.roomType?.trim() || "phòng trọ").toLowerCase();
    const shortAddress = roomData.address.split(",")[0].trim() || roomData.address;
    const details = [
      roomData.price && `- Giá thuê: ${roomData.price}`,
      roomData.area && `- Diện tích: ${roomData.area} m²`,
      roomData.roomType?.trim() && `- Loại phòng: ${roomData.roomType.trim()}`,
    ].filter(Boolean);
    const amenities = roomData.amenities?.filter(Boolean) ?? [];
    return {
      title: `Cho thuê ${roomLabel}${roomData.area ? ` ${roomData.area} m²` : ""} tại ${shortAddress}`.slice(0, 90),
      description: [
        `Cho thuê ${roomLabel} tại ${roomData.address}.`,
        details.length > 0 && `Thông tin phòng:\n${details.join("\n")}`,
        amenities.length > 0 && `Tiện ích có sẵn:\n${amenities.map((name) => `- ${name}`).join("\n")}`,
        "Vui lòng liên hệ để được tư vấn và hẹn lịch xem phòng trực tiếp.",
      ]
        .filter(Boolean)
        .join("\n\n"),
    };
  },
  youthful: (roomData: ListingTemplateInput) => {
    const roomLabel = (roomData.roomType?.trim() || "phòng trọ").toLowerCase();
    const shortAddress = roomData.address.split(",")[0].trim() || roomData.address;
    const amenities = roomData.amenities?.filter(Boolean) ?? [];
    return {
      title: `✨ Cho thuê ${roomLabel}${roomData.area ? ` ${roomData.area} m²` : ""} ở ${shortAddress}${roomData.price ? ` – ${roomData.price}` : ""}`.slice(0, 90),
      description: [
        `✨ Cho thuê ${roomLabel} ở ${roomData.address} nè!`,
        roomData.area && `📐 Diện tích: ${roomData.area} m²`,
        roomData.price && `💰 Giá thuê: ${roomData.price}`,
        amenities.length > 0 && `🛋 Có sẵn:\n${amenities.map((name) => `- ${name}`).join("\n")}`,
        "📞 Nhắn tin hoặc gọi để hẹn xem phòng nha!",
      ]
        .filter(Boolean)
        .join("\n\n"),
    };
  },
};
