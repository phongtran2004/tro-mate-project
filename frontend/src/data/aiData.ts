import { RoomListing } from "@/types/listing";

export interface AIChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  timestamp: string;
  suggestedListings?: string[]; // IDs of room listings
  quickReplies?: string[];
}

export const AI_INITIAL_MESSAGES: AIChatMessage[] = [
  {
    id: "msg-welcome",
    sender: "ai",
    text: "Xin chào bạn! Mình là Trợ lý AI Trọ Mate 🤖. Bạn đang cần tìm phòng trọ tại khu vực nào, tầm giá bao nhiêu hoặc cần hỏi kinh nghiệm thuê trọ, mình sẵn sàng hỗ trợ ngay!",
    timestamp: new Date().toISOString(),
    quickReplies: [
      "Tìm phòng gần ĐH Công Nghiệp TP.HCM dưới 2 triệu",
      "Tìm Studio Quận 1 có ban công full nội thất",
      "Kinh nghiệm làm hợp đồng thuê trọ tránh bị mất cọc",
      "Chi phí tiền điện nước tính như thế nào là hợp lý?"
    ]
  }
];

export const AI_KNOWLEDGE_BASE = [
  {
    keywords: ["công nghiệp", "iuh", "gò vấp", "dưới 2 triệu", "ktx", "sleepbox"],
    response: "Khu vực quanh Đại học Công nghiệp TP.HCM (IUH) Phường 4, Phường 5 Gò Vấp hiện có mô hình KTX/Sleepbox cao cấp rất được ưa chuộng với giá từ 1.2 - 1.8 triệu/tháng bao trọn gói điện nước wifi. Mình gợi ý các căn phòng thực tế phù hợp nhất:",
  },
  {
    keywords: ["quận 1", "studio", "căn hộ mini", "ban công", "cao cấp"],
    response: "Tại Quận 1 (khu vực Đa Kao, Tân Định, Bến Nghé), mức giá căn hộ Studio full nội thất dao động từ 6.5 - 9.5 triệu/tháng. Dưới đây là các căn phòng Studio có ban công thoáng mát và đầy đủ tiện nghi:",
  },
  {
    keywords: ["tân phú", "lê trọng tấn", "huit", "2pn", "gác lửng"],
    response: "Khu vực Tây Thạnh Tân Phú gần ĐH Công Thương (HUIT) có nhiều phòng trọ gác lửng rộng rãi phù hợp ở nhóm bạn sinh viên với chi phí tiết kiệm:",
  },
  {
    keywords: ["cầu giấy", "hà nội", "quốc gia", "sư phạm"],
    response: "Khu vực Cầu Giấy (Hồ Tùng Mậu, Xuân Thủy, Dịch Vọng) gần ĐH Quốc Gia và ĐH Sư Phạm Hà Nội hiện có các phòng trọ khép kín gác xép giá sinh viên rất hợp lý:",
  },
  {
    keywords: ["hợp đồng", "tiền cọc", "mất cọc", "lừa đảo", "lưu ý"],
    response: `Dưới đây là 5 lưu ý vàng từ Trọ Mate khi ký hợp đồng thuê trọ:
1. **Kiểm tra pháp lý:** Yêu cầu chủ nhà xuất trình CCCD và giấy tờ chứng minh quyền sở hữu hoặc hợp đồng ủy quyền quản lý.
2. **Quy định hoàn cọc:** Ghi rõ điều kiện nhận lại tiền cọc (báo trước bao nhiêu ngày, hiện trạng bàn giao phòng).
3. **Đơn giá dịch vụ minh bạch:** Ghi rõ đơn giá Điện (đ/kWh), Nước (đ/m3 hoặc đ/người), Mạng, Rác, Phí xe máy.
4. **Biên bản bàn giao thiết bị:** Chụp ảnh hiện trạng điều hòa, nóng lạnh, tường, cửa trước khi dọn vào.
5. **Giờ giấc & Người ở:** Xác định rõ có giới hạn giờ giấc và phí phát sinh khi bạn bè đến chơi qua đêm không.`
  }
];

/**
 * Thuật toán tìm phòng thực tế từ Database khớp với truy vấn của người dùng
 */
export function matchRealListings(query: string, listings: RoomListing[], limit = 3): RoomListing[] {
  if (!listings || listings.length === 0) return [];
  const q = query.toLowerCase().trim();

  // 1. Lọc theo khớp địa điểm, tiêu đề, loại phòng hoặc mức giá
  const matched = listings.filter((l) => {
    const loc = l.location;
    const fullText = `${l.title} ${loc.district} ${loc.province} ${loc.ward || ""} ${loc.fullAddress}`.toLowerCase();
    
    // Khớp từ khóa địa lý
    if (q.includes("quận 1") && (loc.district.includes("Quận 1") || loc.district.includes("1"))) return true;
    if (q.includes("gò vấp") && loc.district.toLowerCase().includes("gò vấp")) return true;
    if (q.includes("tân phú") && loc.district.toLowerCase().includes("tân phú")) return true;
    if (q.includes("cầu giấy") && loc.district.toLowerCase().includes("cầu giấy")) return true;
    if (q.includes("hà nội") && loc.province.toLowerCase().includes("hà nội")) return true;
    if (q.includes("hồ chí minh") && loc.province.toLowerCase().includes("hồ chí minh")) return true;

    // Khớp mức giá
    if (q.includes("dưới 2 triệu") && l.price.monthly <= 2000000) return true;
    if (q.includes("dưới 3 triệu") && l.price.monthly <= 3000000) return true;
    if (q.includes("dưới 4 triệu") && l.price.monthly <= 4000000) return true;

    // Khớp loại phòng
    if ((q.includes("studio") || q.includes("căn hộ")) && l.category === "CAN_HO_MINI") return true;
    if ((q.includes("ktx") || q.includes("sleepbox")) && l.category === "KTX_SLEEPBOX") return true;
    if (q.includes("ở ghép") && l.category === "O_GHEP") return true;

    // Khớp từ khóa chung trong văn bản
    return q.split(/\s+/).some((word) => word.length > 2 && fullText.includes(word));
  });

  if (matched.length > 0) {
    return matched.slice(0, limit);
  }

  // Nếu không khớp từ khóa cụ thể, lấy top phòng thực tế từ hệ thống
  return listings.slice(0, limit);
}

export const AI_SAMPLE_TEMPLATES = {
  professional: (roomData: { address: string; area: number; bedrooms: number; bathrooms: number; price: string }) => ({
    title: `Cho thuê phòng trọ cao cấp ${roomData.area}m2 tại ${roomData.address} - Đầy đủ tiện nghi`,
    description: `Chính chủ cho thuê phòng trọ cao cấp, thiết kế hiện đại tại ${roomData.address}.
    
• Diện tích: ${roomData.area}m2, thiết kế tối ưu với ${roomData.bedrooms} phòng ngủ, ${roomData.bathrooms} WC riêng biệt.
• Tiện ích nội thất: Điều hòa inverter, tủ lạnh, giường đệm cao su, tủ quần áo, bình nóng lạnh.
• Khu vực an ninh: Khóa cửa vân tay, camera 24/7, chỗ để xe rộng rãi, tự do giờ giấc.
• Giá thuê: ${roomData.price} (Hỗ trợ ký hợp đồng linh hoạt).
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
  }),
  short: (roomData: { address: string; area: number; bedrooms: number; bathrooms: number; price: string }) => ({
    title: `Cho thuê phòng ${roomData.area}m2 giá ${roomData.price} tại ${roomData.address}`,
    description: `Cho thuê phòng trọ ${roomData.area}m2 tại ${roomData.address}. Phòng khép kín, có điều hòa, nóng lạnh, gác xép, chỗ để xe miễn phí, an ninh đảm bảo, giờ tự do. Giá ${roomData.price}. Liên hệ trực tiếp chủ nhà.`
  })
};
