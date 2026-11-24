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
  }>;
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

export const AI_SAMPLE_TEMPLATES = {
  professional: (roomData: { address: string; area: number; bedrooms: number; bathrooms: number; price: string }) => ({
    title: `Cho thuê phòng trọ cao cấp ${roomData.area}m2 tại ${roomData.address} - Đầy đủ tiện nghi`,
    description: `Chính chủ cho thuê phòng trọ cao cấp, thiết kế hiện đại tại ${roomData.address}.
    
• Diện tích: ${roomData.area}m2, thiết kế tối ưu với ${roomData.bedrooms} phòng ngủ, ${roomData.bathrooms} WC riêng biệt.
• Tiện ích nội thất: Điều hòa inverter, tủ lạnh, giường đệm cao su, tủ quần áo, bình nóng lạnh.
• Khu vực an ninh: Khóa cửa vân tay, camera 24/7, chỗ để xe rộng rãi, tự do giờ giấc.
• Giá thuê: ${roomData.price} (Thủ tục nhận phòng nhanh gọn).
Liên hệ ngay để xem phòng trực tiếp và nhận ưu đãi tốt nhất!`
  }),
  youthful: (roomData: { address: string; area: number; bedrooms: number; bathrooms: number; price: string }) => ({
    title: `Phòng trọ Gen Z siêu xinh ${roomData.area}m2 tại ${roomData.address} - Giờ giấc tự do 100%`,
    description: `Pass phòng/Cho thuê căn phòng trọ cực chill tại ${roomData.address} nè cả nhà ơi! ✨

🌿 Phòng rộng ${roomData.area}m2 ngập tràn ánh sáng tự nhiên, tha hồ decor sống ảo.
🌿 Full đồ chỉ việc xách vali vào ở: Máy lạnh mát rượi, tủ lạnh, gác lửng đúc cao không đụng đầu.
🌿 Không chung chủ, giờ giấc tự do 24/7, bạn bè đến chơi thoải mái.
🌿 Gần nhiều trường ĐH và siêu thị, di chuyển 5 phút là tới.
💰 Giá cực yêu: ${roomData.price}. Inbox hoặc alo mình để chốt phòng ngay nha!`
  })
};
