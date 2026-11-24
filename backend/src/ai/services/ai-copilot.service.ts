import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CircuitBreakerService } from '../core/circuit-breaker.service';
import { CopilotChatDto, CopilotChatResponse, ChatActionItem } from '../dto/copilot-chat.dto';
import { ListingStatus, PropertyStatus } from '@prisma/client';
import {
  ParsedUserQuery,
  PriceRange,
  QueryIntent,
  SemanticQueryParser,
} from '../parsers/semantic-query.parser';
import { DistrictEntity, ProvinceEntity, UniversityEntity } from '../constants/vietnam-geo.constants';

/**
 * Khoảng cách hiển thị cho người dùng: dưới 1 km đổi sang mét (làm tròn 50 m) để không hiện "~0 km",
 * từ 1 km trở lên giữ một chữ số thập phân.
 */
export function formatDistanceLabel(distanceKm: number): string {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return '';
  if (distanceKm < 1) {
    const meters = Math.max(50, Math.round((distanceKm * 1000) / 50) * 50);
    return meters >= 1000 ? '~1,0 km' : `~${meters} m`;
  }
  return `~${distanceKm.toFixed(1).replace('.', ',')} km`;
}

@Injectable()
export class AiCopilotService {
  private readonly logger = new Logger(AiCopilotService.name);

  // In-Memory Fast Cache for standard legal & tenancy Q&A (< 5ms response, saves LLM quota)
  private readonly legalFaqCache = new Map<string, string>([
    [
      'cọc',
      `### 📌 LƯU Ý VÀNG VỀ TIỀN CỌC PHÒNG TRỌ (CHỐNG MẤT TIỀN OAN):
1. **Kiểm tra quyền sở hữu chính chủ:** Yêu cầu xem CMND/CCCD của người nhận cọc và Giấy chứng nhận quyền sử dụng đất hoặc Hợp đồng ủy quyền quản lý nhà.
2. **Biên nhận cọc rõ ràng:** Phải ghi chính xác số tiền, thời hạn giữ phòng, ngày bắt đầu tính tiền thuê, và cam kết: *"Nếu bên cho thuê không giao phòng đúng hẹn, phải hoàn trả 100% tiền cọc + bồi thường tương đương"*.
3. **Mức cọc tiêu chuẩn:** Thông thường là 01 tháng tiền phòng (tối đa 02 tháng đối với phòng đầy đủ nội thất cao cấp). Tuyệt đối KHÔNG cọc tiền "giữ chỗ xem phòng" cho bên môi giới không rõ danh tính.
4. **Điều kiện hoàn cọc khi hết hạn:** Ghi rõ thời gian báo trước (thường 30 ngày) và điều kiện trừ tiền nếu phòng hư hao theo hao mòn tự nhiên.`,
    ],
    [
      'hợp đồng',
      `### 📋 CHECKLIST KHI KÝ HỢP ĐỒNG THUÊ TRỌ DÀNH CHO SINH VIÊN:
1. **Chủ thể hợp đồng:** Xác minh đúng chủ nhà hoặc đơn vị vận hành có pháp nhân hợp lệ.
2. **Chi phí cố định & biến đổi:**
   - Giá thuê (cố định trong bao lâu, cam kết không tăng giá bất hợp lý trong suốt kỳ hạn).
   - Giá điện: Khung nhà nước quy định hoặc thỏa thuận (khuyến nghị không vượt quá 3.500đ - 4.000đ/kWh).
   - Giá nước: Tính theo khối (m³) hoặc theo đầu người (thường 80.000đ - 100.000đ/người/tháng).
   - Phí dịch vụ: Rác, wifi, thang máy, máy giặt chung, phí quản lý (phải liệt kê đầy đủ, tránh phát sinh chi phí ẩn).
3. **Biên bản bàn giao hiện trạng:** Ghi nhận số công tơ điện nước ngày nhận phòng, chụp ảnh hiện trạng trang thiết bị (máy lạnh, bình nóng lạnh, cửa, tường).
4. **Quy định giờ giấc & người thân thăm:** Tránh trường hợp chủ nhà tự ý phụ thu phí khi bạn bè/người thân đến chơi qua đêm.`,
    ],
    [
      'điện nước',
      `### ⚡ QUY ĐỊNH GIÁ ĐIỆN NƯỚC NHÀ TRỌ 2026:
1. **Quy định của Bộ Công Thương:** Chủ nhà trọ thu tiền điện của người thuê nhà trọ cao hơn giá quy định của Nhà nước có thể bị xử phạt hành chính từ 20 - 30 triệu đồng (theo Nghị định 134/2013/NĐ-CP & sửa đổi).
2. **Khuyến nghị giá thị trường hợp lý:**
   - Điện: 3.500đ - 3.800đ / kWh (có công tơ riêng từng phòng).
   - Nước máy: 20.000đ - 25.000đ / m³ (nếu có đồng hồ riêng) hoặc 80.000đ - 100.000đ / người / tháng.
   - Internet/Wifi: 50.000đ - 100.000đ / phòng / tháng.
3. Luôn yêu cầu chủ nhà cho xem hóa đơn điện nước tổng nếu tính theo bậc thang nhà nước.`,
    ],
  ]);

  // In-Memory Fast Cache for comprehensive Trọ Mate platform knowledge (< 5ms, 0đ LLM token cost)
  private readonly systemFaqCache = new Map<string, { content: string; quickReplies: string[] }>([
    [
      'nạp tiền',
      {
        content: `### 💳 HƯỚNG DẪN NẠP TIỀN VÀO VÍ TRỌ MATE (TỰ ĐỘNG 24/7):
1. **Truy cập:** Vào mục **Quản lý ví** (tại menu cá nhân hoặc thanh điều hướng).
2. **Nhập số tiền:** Điền số tiền bạn muốn nạp (tối thiểu 10.000đ).
3. **Quét mã VietQR:** Hệ thống tạo mã QR PayOS Napas 247 tương ứng. Mở ứng dụng ngân hàng bất kỳ để quét mã.
4. **Cộng tiền tức thì:** Giao dịch được xử lý hoàn toàn tự động trong 3 - 5 giây, không cần chờ duyệt thủ công. Số dư ví dùng để mua các gói đẩy tin VIP (Diamond, Gold, Silver) hoặc gói dịch vụ.`,
        quickReplies: ['Bảng giá các gói đẩy tin VIP', 'Cách kiểm tra số dư ví', 'Hướng dẫn quét VietQR Napas 247'],
      },
    ],
    [
      'ví',
      {
        content: `### 👛 VÍ ĐIỆN TỬ TRỌ MATE:
- Ví dùng để quản lý số dư, thanh toán các gói đẩy tin VIP theo ngày/tháng và các tiện ích nâng cấp.
- Nạp tiền tự động qua VietQR PayOS Napas 247 trong 3 giây.
- Xem toàn bộ lịch sử biến động số dư và hóa đơn giao dịch chi tiết minh bạch tại trang **Quản lý ví**.`,
        quickReplies: ['Hướng dẫn quy trình nạp tiền PayOS', 'Bảng giá các gói đẩy tin VIP', 'Cách rút tiền từ ví'],
      },
    ],
    [
      'rút tiền',
      {
        content: `### 💸 HƯỚNG DẪN RÚT TIỀN TỪ VÍ VỀ TÀI KHOẢN NGÂN HÀNG:
1. **Dành cho Chủ trọ:** Bạn có thể rút số dư doanh thu hoặc tiền thừa về tài khoản ngân hàng chính chủ.
2. **Quy trình:** Vào mục **Quản lý ví** ➔ Chọn tab **Rút tiền** ➔ Nhập số tiền cần rút ➔ Điền STK ngân hàng và Tên chủ tài khoản.
3. **Thời gian xử lý:** Yêu cầu rút tiền được kế toán Trọ Mate đối soát và chuyển khoản trong vòng 2 - 24 giờ làm việc.`,
        quickReplies: ['Kiểm tra lịch sử giao dịch ví', 'Quy định rút tiền tối thiểu', 'Liên hệ hỗ trợ tài chính'],
      },
    ],
    [
      'gói vip',
      {
        content: `### 👑 BẢNG GIÁ & ĐẶC QUYỀN CÁC GÓI ĐẨY TIN VIP TRỌ MATE:
1. **VIP Kim Cương (VIP_DIAMOND):**
   - Vị trí: Luôn được ghim tại top 1 đầu trang tìm kiếm và bản đồ.
   - Nhận diện: Huy hiệu đỏ ruby sang trọng kèm biểu tượng Kim Cương.
   - Tiếp cận: Gấp 5 lần tin thường; được Trợ lý AI ưu tiên đề xuất đầu tiên cho khách thuê.
2. **VIP Vàng (VIP_GOLD):**
   - Vị trí: Hiển thị ngay sau VIP Kim Cương, trên tin thường.
   - Nhận diện: Huy hiệu vàng hổ phách kèm icon Vương miện.
   - Tiếp cận: Gấp 3 lần tin thường.
3. **VIP Bạc (VIP_SILVER):**
   - Nhận diện: Huy hiệu bạc kim loại thanh lịch, chi phí tiết kiệm.
4. **Tin thường (Standard):** Miễn phí đăng tin theo thứ tự thời gian.`,
        quickReplies: ['Hướng dẫn nạp tiền PayOS', 'Cách mua gói đẩy tin VIP', 'Quy trình đăng tin cho thuê'],
      },
    ],
    [
      'đẩy tin',
      {
        content: `### 🚀 DỊCH VỤ ĐẨY TIN LÊN TOP TRỌ MATE:
1. **Cách thực hiện:** Vào mục **Quản lý tin đăng** ➔ Chọn tin muốn đẩy ➔ Bấm nút **"Nâng cấp VIP / Đẩy tin"** ➔ Chọn gói VIP phù hợp (Kim Cương, Vàng, Bạc).
2. **Lợi ích:** Tin đăng được đưa lên vị trí trang nhất, gắn nhãn huy hiệu nổi bật, tăng lượt xem phòng gấp 3-5 lần và nhận cuộc gọi từ khách thuê sớm nhất.`,
        quickReplies: ['Bảng giá các gói đẩy tin VIP', 'Hướng dẫn nạp tiền vào ví', 'Mẹo viết bài thu hút khách thuê'],
      },
    ],
    [
      'đặt lịch',
      {
        content: `### 📅 QUY TRÌNH ĐẶT LỊCH HẸN XEM PHÒNG TRỰC TIẾP:
1. **Dành cho Khách thuê:** Trên trang chi tiết phòng trọ bất kỳ, bạn bấm nút **"Đặt lịch xem phòng"** ➔ Chọn ngày và khung giờ mong muốn ➔ Gửi yêu cầu.
2. **Dành cho Chủ trọ:** Hệ thống thông báo lịch hẹn mới trong mục **LeadManager** để chủ trọ xác nhận, từ chối hoặc đề xuất giờ khác.
3. **Liên hệ trực tiếp:** Khách thuê cũng có thể bấm nút **"Gọi điện thoại"** hoặc **"Chat Zalo 1-chạm"** để trao đổi trực tiếp với chủ trọ ngay lập tức.`,
        quickReplies: ['Cách hủy lịch hẹn xem phòng', 'Kinh nghiệm khi đi xem phòng', 'Cách liên hệ trực tiếp chủ trọ'],
      },
    ],
    [
      'hủy lịch',
      {
        content: `### ❌ HƯỚNG DẪN HỦY HOẶC DỜI LỊCH HẸN XEM PHÒNG:
1. **Khách thuê:** Vào trang cá nhân ➔ Chọn mục **Lịch hẹn của tôi** ➔ Bấm vào lịch hẹn cần hủy ➔ Bấm **"Hủy lịch"** kèm lý do (ví dụ: bận việc đột xuất, đã tìm được phòng khác).
2. **Chủ trọ:** Trong mục **LeadManager**, bấm vào lịch hẹn để từ chối hoặc nhắn tin cho khách thuê để hẹn khung giờ thuận tiện hơn.`,
        quickReplies: ['Quy trình đặt lịch xem phòng mới', 'Cách chat Zalo với chủ trọ', 'Kinh nghiệm xem phòng thực tế'],
      },
    ],
    [
      'đăng tin',
      {
        content: `### ✍️ CÁCH ĐĂNG TIN CHO THUÊ TRỌ HIỆU QUẢ TRÊN TRỌ MATE:
1. **Bước 1 (Vị trí & Danh mục):** Nhập địa chỉ chính xác, chọn toạ độ GPS hoặc dùng nút "Vị trí của tôi" để ghim chính xác trên Bản đồ số.
2. **Bước 2 (Thông tin & Tiện ích):** Nhập diện tích, giá thuê. Đặc biệt, bạn có thể bấm **"Trợ lý AI viết bài"** (AITitleDescModal) để AI tự động tạo Tiêu đề chuẩn SEO và Bài viết mô tả chuyên nghiệp trong 3 giây.
3. **Bước 3 (Hình ảnh thực tế):** Tải lên tối thiểu 3 hình ảnh phòng rõ nét, chụp các góc phòng, nhà vệ sinh và lối đi.`,
        quickReplies: ['Trợ lý AI viết bài tự động', 'Bảng giá các gói đẩy tin VIP', 'Cách định vị phòng trên bản đồ'],
      },
    ],
    [
      'viết bài',
      {
        content: `### ✨ TÍNH NĂNG TRỢ LÝ AI SÁNG TẠO TIN ĐĂNG (AITitleDescModal):
- Dành cho chủ trọ tại Bước 2 khi đăng tin:
1. Bấm nút **"✨ Tạo tự động bằng AI"** bên cạnh ô Tiêu đề hoặc Mô tả.
2. Chọn 1 trong 3 phong cách viết:
   - **Trẻ trung, sinh động:** Thu hút sinh viên, Gen Z, ngôn từ gần gũi.
   - **Chuyên nghiệp, tin cậy:** Phù hợp người đi làm, gia đình trẻ, rõ ràng thông số.
   - **Tối giản, súc tích:** Nhấn mạnh giá tiền, cự ly và tiện ích nổi bật.
3. AI tự động tạo tiêu đề chuẩn SEO Google và bài viết hấp dẫn trong 2 giây!`,
        quickReplies: ['Hướng dẫn 3 bước đăng tin', 'Cách mua gói đẩy tin VIP', 'Cách chụp ảnh phòng trọ đẹp'],
      },
    ],
    [
      'hóa đơn',
      {
        content: `### 🧾 TÍNH NĂNG QUẢN LÝ HÓA ĐƠN & NHẮC NỢ QUA ZALO:
- Dành riêng cho Chủ trọ quản lý dãy trọ và phòng thuê:
1. **Lập hóa đơn tự động:** Tự động tính tiền phòng, tiền điện (theo số kWh tiêu thụ), tiền nước và phí dịch vụ.
2. **Gạch nợ VietQR:** Trên mỗi hóa đơn có mã VietQR Napas 247 riêng biệt, khi người thuê chuyển khoản đúng cú pháp, hệ thống tự động gạch nợ thành công.
3. **Nhắc nợ Zalo ZNS:** Gửi thông báo nhắc nợ trực tiếp vào tài khoản Zalo của người thuê chỉ với 1 cú click.`,
        quickReplies: ['Cách chốt số điện nước hàng tháng', 'Gửi nhắc nợ Zalo ZNS 1-chạm', 'Báo cáo doanh thu cho chủ trọ'],
      },
    ],
    [
      'quản lý người thuê',
      {
        content: `### 🧾 TÍNH NĂNG QUẢN LÝ NGƯỜI THUÊ & HÓA ĐƠN ĐIỆN NƯỚC:
- Dành riêng cho Chủ trọ quản lý dãy trọ và phòng thuê trên Trọ Mate:
1. **Quản lý danh sách người thuê:** Lưu trữ thông tin khách thuê, hợp đồng, lịch sử thanh toán tập trung trên phần mềm.
2. **Lập hóa đơn & Chốt số điện nước:** Hàng tháng nhập số điện nước mới, hệ thống tự động tính tiền phòng, tiền điện, tiền nước và phí dịch vụ.
3. **Gạch nợ tự động VietQR:** Mỗi hóa đơn có mã VietQR riêng biệt, khách thuê chuyển khoản đúng cú pháp là hệ thống tự động gạch nợ.
4. **Gửi nhắc nợ Zalo ZNS 1-chạm:** Gửi hóa đơn và thông báo nhắc nợ trực tiếp vào tài khoản Zalo của người thuê chỉ với 1 cú click!`,
        quickReplies: ['Cách chốt số điện nước hàng tháng', 'Gửi nhắc nợ Zalo ZNS 1-chạm', 'Báo cáo doanh thu cho chủ trọ'],
      },
    ],
    [
      'chốt điện nước',
      {
        content: `### 🧾 HƯỚNG DẪN CHỐT SỐ ĐIỆN NƯỚC & LẬP HÓA ĐƠN:
1. **Ghi nhận chỉ số:** Cuối tháng chủ trọ vào mục **Quản lý hóa đơn** ➔ Chọn phòng cần chốt ➔ Nhập chỉ số điện (kWh) và nước (m³) mới.
2. **Hệ thống tính tự động:** Trọ Mate tự trừ đi chỉ số cũ, nhân với đơn giá đã cài đặt để ra số tiền chính xác 100%.
3. **Phát hành & Nhắc nợ Zalo:** Bấm **"Phát hành hóa đơn"** kèm mã VietQR và gửi thông báo nhắc nợ qua Zalo ZNS cho người thuê.`,
        quickReplies: ['Gửi nhắc nợ Zalo ZNS', 'Cách kết nối VietQR Napas 247', 'Quy định giá điện nước nhà nước'],
      },
    ],
    [
      'nhắc nợ',
      {
        content: `### 📲 TÍNH NĂNG NHẮC NỢ TỰ ĐỘNG QUA ZALO ZNS:
- Sau khi chủ trọ lập hóa đơn hàng tháng, hệ thống cung cấp nút **"Gửi nhắc nợ Zalo"**:
1. Thông báo chi tiết tiền phòng, số điện, số nước kèm link xem hóa đơn và mã VietQR thanh toán nhanh.
2. Tin nhắn được gửi trực tiếp qua Zalo Official Account của Trọ Mate tới số điện thoại người thuê.
3. Giúp chủ trọ thu tiền đúng hạn 100%, không cần phải đi gõ cửa từng phòng!`,
        quickReplies: ['Cách lập hóa đơn điện nước', 'Quản lý hợp đồng người thuê', 'Gạch nợ tự động VietQR'],
      },
    ],
    [
      'bản đồ',
      {
        content: `### 🗺️ TÍNH NĂNG BẢN ĐỒ SỐ KHÔNG GIAN MAPLIBRE GL (/ban-do):
1. **Định vị vị trí hiện tại:** Bấm nút **"Vị trí của tôi"** 📍 để bản đồ định vị chính xác vị trí của bạn qua GPS.
2. **Đo cự ly & Khoảng cách (km):** Khi bấm vào bất kỳ phòng trọ nào, hệ thống tự động vẽ đường nối không gian 2 lớp và hiển thị cự ly (ví dụ: *Cách bạn: 1.8 km*).
3. **Lọc không gian:** Lọc các phòng trong bán kính 1km, 3km, 5km quanh các trường đại học hoặc vị trí làm việc.`,
        quickReplies: ['Mở Bản đồ số định vị GPS', 'Cách sử dụng nút Vị trí của tôi', 'Lọc phòng theo bán kính GPS'],
      },
    ],
    [
      'mật khẩu',
      {
        content: `### 🔐 HƯỚNG DẪN ĐỔI MẬT KHẨU & KHÔI PHỤC TÀI KHOẢN:
1. **Đổi mật khẩu:** Đăng nhập ➔ Vào **Hồ sơ cá nhân** ➔ Chọn mục **Đổi mật khẩu** ➔ Nhập mật khẩu hiện tại và mật khẩu mới ➔ Bấm **Lưu thay đổi**.
2. **Quên mật khẩu:** Tại trang Đăng nhập, bấm **"Quên mật khẩu?"** ➔ Nhập email đăng ký ➔ Hệ thống gửi mã OTP xác nhận để đặt lại mật khẩu mới an toàn trong 1 phút.`,
        quickReplies: ['Chính sách bảo mật tài khoản', 'Cách đăng ký tài khoản chủ trọ', 'Liên hệ hỗ trợ kỹ thuật'],
      },
    ],
    [
      'tài khoản',
      {
        content: `### 👤 HỆ THỐNG VAI TRÒ & PHÂN QUYỀN TRÊN TRỌ MATE:
1. **Khách thuê (TENANT):** Tìm phòng AI, xem bản đồ GPS, lưu phòng yêu thích, đặt lịch xem phòng trực tiếp, đánh giá review phòng trọ.
2. **Chủ trọ (LANDLORD):** Đăng tin cho thuê, mua gói VIP đẩy tin, quản lý danh sách phòng, lập hợp đồng điện tử, chốt điện nước và gửi hóa đơn Zalo ZNS.
3. **Quản trị viên (ADMIN):** Kiểm duyệt tin đăng, xử lý báo cáo vi phạm, quản lý cổng thanh toán PayOS và bảo mật hệ thống.`,
        quickReplies: ['Cách đăng ký làm chủ trọ', 'Quy trình đăng tin cho thuê', 'Bảng giá các gói đẩy tin VIP'],
      },
    ],
    [
      'yêu thích',
      {
        content: `### ❤️ TÍNH NĂNG LƯU PHÒNG YÊU THÍCH:
1. **Cách lưu:** Bấm vào biểu tượng trái tim (❤️) ở góc mỗi thẻ phòng trọ hoặc trên trang chi tiết phòng.
2. **Xem lại:** Truy cập mục **Phòng yêu thích** trong trang cá nhân để so sánh giá tiền, diện tích và liên hệ chủ trọ khi cần.`,
        quickReplies: ['Cách đánh giá review phòng trọ', 'Mở Bản đồ số tìm phòng', 'Quy trình đặt lịch xem phòng'],
      },
    ],
    [
      'đánh giá',
      {
        content: `### ⭐ TÍNH NĂNG ĐÁNH GIÁ & REVIEW PHÒNG TRỌ:
1. **Minh bạch cộng đồng:** Khách thuê sau khi xem phòng hoặc kết thúc hợp đồng có thể chấm điểm sao (1 - 5 sao) và để lại bình luận khách quan.
2. **Nội dung đánh giá:** Về an ninh, thái độ chủ trọ, tình trạng phòng thực tế so với ảnh chụp. Giúp cộng đồng sinh viên chọn được phòng trọ ưng ý nhất!`,
        quickReplies: ['Cách lưu phòng yêu thích', 'Quy trình đặt lịch xem phòng', 'Báo cáo tin đăng sai sự thật'],
      },
    ],
    [
      'liên hệ chủ trọ',
      {
        content: `### 📞 3 CÁCH LIÊN HỆ CHỦ TRỌ NHANH NHẤT TRÊN TRỌ MATE:
1. **Gọi điện thoại trực tiếp:** Bấm nút **"Gọi điện"** trên trang chi tiết để gọi ngay cho chủ trọ qua số điện thoại chính chủ đã xác thực OTP.
2. **Chat Zalo 1-chạm:** Bấm nút **"Chat Zalo"** để mở khung chat trực tiếp với tài khoản Zalo của chủ trọ.
3. **Đặt lịch hẹn online:** Bấm nút **"Đặt lịch xem phòng"** để chủ trọ chuẩn bị đón tiếp bạn chu đáo.`,
        quickReplies: ['Quy trình đặt lịch hẹn xem phòng', 'Kinh nghiệm xem phòng thực tế', 'Cách nhận biết phòng trọ lừa đảo'],
      },
    ],
    [
      'báo cáo',
      {
        content: `### 🛡️ CƠ CHẾ BẢO MẬT & BÁO CÁO PHÒNG TRỌ VI PHẠM:
- Trọ Mate cam kết môi trường thuê trọ minh bạch, loại bỏ tin giả:
1. **Xác thực số điện thoại:** 100% chủ trọ đều phải xác thực số điện thoại qua mã OTP.
2. **Huy hiệu Tích xanh:** Cấp cho chủ trọ đã kiểm duyệt hồ sơ giấy tờ nhà.
3. **Báo cáo tin vi phạm:** Nếu bạn phát hiện phòng trọ ảo, giá chênh lệch hoặc có hành vi lừa đảo, hãy bấm nút **"Báo cáo tin đăng"** ở trang chi tiết. Ban quản trị sẽ rà soát và khóa tin trong vòng 24h.`,
        quickReplies: ['Kinh nghiệm thuê phòng tránh mất cọc', 'Cách nhận biết phòng trọ lừa đảo', 'Liên hệ ban quản trị Trọ Mate'],
      },
    ],
    [
      'công nghệ',
      {
        content: `### 💻 KIẾN TRÚC CÔNG NGHỆ HIỆN ĐẠI CỦA TRỌ MATE:
- **Frontend:** Next.js 14 App Router, TypeScript, Tailwind CSS, Redux Toolkit, Lucide Icons.
- **Bản đồ không gian GIS:** MapLibre GL với thuật toán khoảng cách Haversine chính xác theo mét.
- **Backend:** NestJS 11, Prisma ORM, PostgreSQL tối ưu hóa Lean DB Projection.
- **Trí tuệ nhân tạo (AI):** Google Gemini Pro / Flash kết hợp Semantic Query Parser & RAG Pipeline.
- **Thanh toán số:** Cổng PayOS tích hợp chuẩn VietQR Napas 247 tự động hóa 100%.`,
        quickReplies: ['Trợ lý AI Trọ Mate làm được gì', 'Mở Bản đồ số không gian GIS', 'Hướng dẫn nạp tiền PayOS'],
      },
    ],
    [
      'trọ mate là gì',
      {
        content: `### 🏡 TRỌ MATE - HỆ SINH THÁI TÌM KIẾM & QUẢN LÝ NHÀ TRỌ THÔNG MINH AI:
Trọ Mate là nền tảng PropTech tiên phong kết hợp Trí tuệ nhân tạo và Bản đồ số không gian tại Việt Nam:
1. **Dành cho Sinh viên & Người thuê:** Tìm phòng bằng AI Copilot tự nhiên, Bản đồ số MapLibre định vị GPS, đặt lịch xem phòng trực tiếp, 100% tin đăng xác thực.
2. **Dành cho Chủ trọ:** Công cụ AI viết bài chuẩn SEO, quản lý tòa nhà, lập hóa đơn tự động, gạch nợ VietQR và gửi nhắc nợ Zalo ZNS tiện lợi.
3. **Minh bạch & An toàn:** Triệt tiêu hoàn toàn tin ảo, bảo vệ tiền cọc của sinh viên.`,
        quickReplies: ['Mở Bản đồ số tìm phòng quanh tôi', 'Hướng dẫn đăng tin cho thuê', 'Bảng giá các gói đẩy tin VIP'],
      },
    ],
    [
      'hội viên',
      {
        content: `### 💎 GÓI HỘI VIÊN CHỦ TRỌ (MEMBERSHIP PACKAGES):
- Dành riêng cho Chủ trọ quản lý nhiều phòng, tối ưu hóa chi phí đăng tin:
1. **Quyền lợi nổi bật:**
   - Tặng kèm voucher đẩy tin VIP Kim Cương / VIP Vàng hàng tháng.
   - Giảm trực tiếp từ 15% - 30% giá mua các gói đẩy tin lẻ.
   - Huy hiệu "Chủ trọ Kim Cương / Hội viên uy tín" trên trang cá nhân và tin đăng.
2. **Cách đăng ký:** Vào mục **Quản lý tài khoản** ➔ Chọn **Gói Hội viên** ➔ Chọn chu kỳ thanh toán (1 tháng, 3 tháng, 1 năm) qua ví Trọ Mate!`,
        quickReplies: ['Bảng giá các gói đẩy tin VIP', 'Cách nạp tiền vào ví', 'Đăng tin cho thuê mới'],
      },
    ],
    [
      'duyệt tin',
      {
        content: `### ⏱️ QUY ĐỊNH & THỜI GIAN KIỂM DUYỆT TIN ĐĂNG:
1. **Thời gian duyệt:** Ban quản trị Trọ Mate kiểm duyệt tin đăng trong vòng **30 phút - 2 giờ làm việc** (8h00 - 22h00 hàng ngày).
2. **Tiêu chuẩn tin được duyệt ngay:**
   - Địa chỉ phòng trọ chính xác, rõ ràng số nhà, tên đường, phường/xã.
   - Giá thuê minh bạch, đúng thực tế thị trường.
   - Tối thiểu 3 ảnh chụp thực tế rõ nét, không chèn watermark số điện thoại đè lên ảnh.
   - Tài khoản đã xác thực số điện thoại OTP.
3. **Lưu ý:** Tin đăng có dấu hiệu phòng ảo, lừa đảo cọc sẽ bị từ chối và khóa tài khoản vĩnh viễn!`,
        quickReplies: ['Mẹo chụp ảnh phòng trọ đẹp', 'Trợ lý AI viết bài tự động', 'Chính sách bảo mật Trọ Mate'],
      },
    ],
    [
      'chụp ảnh',
      {
        content: `### 📸 5 MẸO CHỤP ẢNH PHÒNG TRỌ THU HÚT KHÁCH GẤP 3 LẦN:
1. **Ánh sáng tự nhiên:** Mở toang rèm cửa sổ và bật tất cả đèn trong phòng, chụp vào ban ngày (9h - 15h).
2. **Góc chụp rộng:** Đứng ở góc phòng ngang tầm mắt, chụp bao quát toàn bộ không gian sàn và trần.
3. **Dọn dẹp gọn gàng:** Dọn sạch rác, đồ dùng cá nhân bừa bộn trước khi chụp.
4. **Đầy đủ các khu vực:** Bắt buộc có ảnh: Không gian ngủ/sinh hoạt, Nhà vệ sinh (WC), Khu vực bếp, Ban công/cửa sổ và Khu để xe/cổng vào.
5. **Không dùng filter đổi màu:** Chụp chân thực để khách xem phòng thực tế không bị hụt hẫng!`,
        quickReplies: ['Trợ lý AI viết mô tả phòng', 'Quy trình đăng tin cho thuê', 'Bảng giá gói đẩy tin VIP'],
      },
    ],
    [
      'tích xanh',
      {
        content: `### 🛡️ HUY HIỆU TÍCH XANH CHÍNH CHỦ TRÊN TRỌ MATE:
1. **Ý nghĩa:** Tích xanh khẳng định tin đăng thuộc sở hữu của chủ nhà hoặc người quản lý chính thức, giúp tăng độ uy tín và lượt liên hệ của khách thuê gấp 3 lần.
2. **Cách nhận Tích xanh:**
   - **Bước 1:** Xác thực số điện thoại chính chủ bằng mã OTP.
   - **Bước 2:** Vào mục **Hồ sơ cá nhân** ➔ Chọn **Xác minh chính chủ**.
   - **Bước 3:** Tải lên ảnh chụp CCCD/CMND và Giấy chứng nhận quyền sở hữu nhà (hoặc Hợp đồng ủy quyền quản lý vận hành).
3. **Thời gian xét duyệt:** Trong vòng 24h làm việc.`,
        quickReplies: ['Quy định kiểm duyệt tin', 'Bảo mật thông tin cá nhân', 'Đăng tin cho thuê mới'],
      },
    ],
    [
      'thú cưng',
      {
        content: `### 🐾 PHÒNG TRỌ CHO PHÉP NUÔI THÚ CƯNG (PET-FRIENDLY):
- Trọ Mate có hệ thống gắn nhãn riêng cho phòng **Cho phép nuôi thú cưng** (chó, mèo):
1. **Dành cho Người thuê:** Khi tìm phòng, bạn có thể lọc theo tiện ích "Nuôi thú cưng" hoặc nhắn AI để tìm phòng thoáng mát có ban công.
2. **Kinh nghiệm thuê phòng:**
   - Luôn trao đổi trước với chủ nhà về giống thú cưng, cân nặng và thói quen vệ sinh.
   - Ký cam kết bảo đảm vệ sinh chung, không để thú cưng gây tiếng ồn ảnh hưởng phòng lân cận.
   - Chủ nhà có thể yêu cầu phụ thu vệ sinh hoặc tiền cọc thiết bị nếu thú cưng làm hư hại rèm/nệm.`,
        quickReplies: ['Tìm phòng có ban công thoáng', 'Kinh nghiệm thuê phòng trọ', 'Mẫu hợp đồng thuê trọ'],
      },
    ],
    [
      'khóa vân tay',
      {
        content: `### 🔐 PHÒNG TRỌ GIỜ GIẤC TỰ DO & KHÓA VÂN TAY:
1. **Đặc điểm nổi bật:**
   - Không chung chủ, bạn được cấp vân tay hoặc thẻ từ để ra vào cổng 24/24.
   - Hệ thống camera an ninh giám sát hành lang và khu để xe xuyên suốt ngày đêm.
2. **Lợi ích:** Cực kỳ phù hợp cho sinh viên làm thêm ca tối hoặc người đi làm văn phòng linh hoạt giờ giấc.
👉 Bạn có thể nhắn cho mình: *"Tìm phòng trọ giờ giấc tự do không chung chủ"* kèm khu vực mong muốn để mình lọc ngay nhé!`,
        quickReplies: ['Tìm phòng giờ giấc tự do', 'Tìm phòng có camera an ninh', 'Kinh nghiệm xem phòng thực tế'],
      },
    ],
    [
      'sleepbox',
      {
        content: `### 📦 MÔ HÌNH SLEEPBOX & KÍ TÚC XÁ CAO CẤP:
1. **Đặc điểm:** Mô hình phòng ngủ dạng hộp kén riêng tư, trang bị đầy đủ nệm, bàn gấp, đèn đọc sách, ổ cắm điện, máy lạnh 24/7 và rèm che tuyệt đối kín đáo.
2. **Giá thuê:** Dao động từ **900.000đ - 1.800.000đ/tháng** (thường đã bao trọn gói tiền điện, tiền nước, wifi và dọn vệ sinh hàng tuần).
3. **Ưu điểm:** Chi phí siêu tiết kiệm, không gian sạch sẽ, vị trí trung tâm gần các trường đại học lớn.`,
        quickReplies: ['Tìm Sleepbox giá rẻ gần tôi', 'So sánh Sleepbox và Phòng trọ thường', 'Kinh nghiệm ở KTX'],
      },
    ],
    [
      'hoàn cọc',
      {
        content: `### 💰 QUY TRÌNH & ĐIỀU KIỆN HOÀN LẠI TIỀN CỌC KHI HẾT HỢP ĐỒNG:
1. **Thời gian báo trước:** Báo cho chủ nhà trước tối thiểu **30 ngày** (hoặc theo số ngày ghi rõ trong Hợp đồng thuê).
2. **Chốt số điện nước:** Cùng chủ trọ ghi lại chỉ số công tơ điện nước vào ngày trả phòng.
3. **Đối chiếu hiện trạng:** Kiểm kê lại tài sản, đồ đạc theo **Biên bản bàn giao lúc nhận phòng**.
4. **Nhận lại tiền cọc:** Chủ trọ trừ đi tiền điện nước kỳ cuối và chi phí hư hỏng (nếu có do lỗi người thuê), sau đó chuyển khoản trả lại tiền cọc ngay khi nhận lại chìa khóa phòng.`,
        quickReplies: ['Mẫu hợp đồng thuê trọ chuẩn', 'Mẫu biên bản bàn giao phòng', 'Cách giải quyết khi chủ nhà quỵt cọc'],
      },
    ],
    [
      'bàn giao',
      {
        content: `### 📋 CHECKLIST BIÊN BẢN BÀN GIAO PHÒNG TRỌ (CHỐNG MẤT CỌC):
- Khi nhận phòng, bạn nhất định phải cùng chủ nhà lập biên bản ghi nhận:
1. **Chỉ số công tơ:** Số điện (kWh) và số nước (m³) tại thời điểm bắt đầu vào ở (chụp ảnh lưu lại).
2. **Tình trạng tường và gạch:** Ghi nhận các vết nứt, bong tróc sơn, ố vàng sẵn có.
3. **Thiết bị điện tử:** Kiểm tra máy lạnh (làm lạnh tốt không, remote), bình nóng lạnh, bóng đèn, quạt trần.
4. **Nhà vệ sinh:** Vòi sen, lavabo, bồn cầu có bị rò rỉ nước hay tắc nghẽn không.
5. **Chìa khóa & Thẻ từ:** Số lượng chìa khóa cổng, khóa phòng, thẻ xe được cấp.`,
        quickReplies: ['Quy trình hoàn tiền cọc', 'Mẫu hợp đồng thuê trọ', 'Kinh nghiệm thuê phòng sinh viên'],
      },
    ],
  ]);

  constructor(
    private readonly prisma: PrismaService,
    private readonly circuitBreaker: CircuitBreakerService,
    private readonly queryParser: SemanticQueryParser,
  ) {}

  /**
   * Pipeline chính xử lý đàm thoại thông minh và truy vấn RAG
   */
  async chat(dto: CopilotChatDto, abortSignal?: AbortSignal, userId?: string): Promise<CopilotChatResponse> {
    const rawText = dto.message.trim();
    const parsed = this.queryParser.parse(rawText);

    // Lưu vết câu hỏi vào CSDL (SearchQuery) nếu có userId để phục vụ thống kê & analytics
    if (userId) {
      this.prisma.searchQuery
        .create({
          data: {
            rawQuery: rawText,
            searchType: 'AI_COPILOT',
            userId,
          },
        })
        .catch((err) => {
          this.logger.debug(`Failed to log searchQuery: ${err.message}`);
        });
    }

    // 0. Kế thừa ngữ cảnh đàm thoại đa lượt (Multi-turn Context Continuity)
    // Nếu câu hỏi hiện tại thiếu địa điểm (ví dụ: "Có phòng nào có ban công không bạn?"),
    // hệ thống sẽ tự động quét ngược lại lịch sử trò chuyện để kế thừa trường/quận/tỉnh và khoảng giá!
    if (!parsed.district && !parsed.university && !parsed.province && dto.history && dto.history.length > 0) {
      for (let i = dto.history.length - 1; i >= 0; i--) {
        const item = dto.history[i];
        if (item.role === 'user') {
          const prev = this.queryParser.parse(item.content);
          if (!parsed.university && prev.university) {
            parsed.university = prev.university;
            parsed.district = prev.district;
            parsed.province = prev.province;
          } else if (!parsed.district && prev.district) {
            parsed.district = prev.district;
            parsed.province = prev.province;
          } else if (!parsed.province && prev.province) {
            parsed.province = prev.province;
          }
          if (!parsed.priceRange.maxPrice && prev.priceRange.maxPrice) {
            parsed.priceRange.maxPrice = prev.priceRange.maxPrice;
          }
          if (parsed.university || parsed.district || parsed.province) break;
        }
      }
    }

    // 0. Chặn tuyệt đối hành vi khai thác thông tin mật, API keys, DB password, Jailbreak
    if (parsed.intent === QueryIntent.SECURITY_GUARDRAIL) {
      return this.handleSecurityGuardrail(dto.sessionId);
    }

    // 1. Chào hỏi thuần túy
    if (parsed.intent === QueryIntent.PURE_GREETING) {
      return this.handlePureGreeting(dto.sessionId);
    }

    // 2. Thao tác nhanh & Hành động nghiệp vụ (Actionable Intent: Số dư, Nạp tiền, Lịch hẹn, Đăng tin, GPS)
    if (parsed.intent === QueryIntent.USER_ACTION) {
      return this.handleUserAction(parsed, dto, userId, abortSignal);
    }

    // 3. Hỏi về vị trí hiện tại / đo khoảng cách ("gần chỗ tôi", "khoảng bao nhiêu km")
    if (parsed.intent === QueryIntent.GEOLOCATION_QUERY) {
      return this.handleGeolocationQuery(parsed, dto);
    }

    // 4. Hỏi về hệ thống & tính năng Trọ Mate (Nạp tiền, Đăng tin, Gói VIP, Đặt lịch hẹn, Bản đồ)
    if (parsed.intent === QueryIntent.SYSTEM_GUIDE) {
      return this.handleSystemGuide(parsed, dto, abortSignal);
    }

    // 5. Tư vấn pháp lý / hợp đồng / điện nước (ưu tiên Fast Cache)
    if (parsed.intent === QueryIntent.LEGAL_ADVISORY) {
      return this.handleLegalAdvisory(parsed, dto, abortSignal);
    }

    // 6. Tìm bạn ở ghép
    if (parsed.intent === QueryIntent.ROOMMATE_FINDING) {
      return this.handleRoommateAdvisory(parsed, dto);
    }

    // 7. Tìm kiếm phòng trọ (Geospatial Radius & Multi-Tier Resolution)
    return this.handleListingSearch(parsed, dto, abortSignal, userId);
  }

  // ==========================================
  // INTENT HANDLERS
  // ==========================================

  private async handleUserAction(
    parsed: ParsedUserQuery,
    dto: CopilotChatDto,
    userId?: string,
    abortSignal?: AbortSignal,
  ): Promise<CopilotChatResponse> {
    const actionType = parsed.actionType;

    // 1. Kiểm tra số dư ví
    if (actionType === 'WALLET_BALANCE') {
      if (userId) {
        const wallet = await this.prisma.wallet.findUnique({
          where: { userId },
          select: { balance: true, status: true },
        });

        const balanceNum = wallet ? Number(wallet.balance) : 0;
        const formatted = balanceNum.toLocaleString('vi-VN');

        return {
          message: `### 💳 THÔNG TIN VÍ TIỀN TRỌ MATE CỦA BẠN:\n- **Số dư khả dụng:** \`${formatted} đ\`\n- **Trạng thái ví:** ${wallet?.status === 'ACTIVE' ? 'Đang hoạt động bình thường' : 'Đang tạm khóa'}\n\nBạn có thể nạp thêm tiền qua VietQR Napas 247 tự động gạch nợ trong 30 giây để mua gói đẩy tin VIP hoặc gia hạn dịch vụ!`,
          suggestedListings: [],
          actions: [
            { label: 'Nạp tiền vào ví', actionType: 'DEPOSIT', url: '#deposit', icon: 'wallet' },
            { label: 'Lịch sử giao dịch', actionType: 'NAVIGATE', url: '/quan-ly/goi-dich-vu', icon: 'history' },
          ],
          quickReplies: ['Bảng giá các gói đẩy tin VIP', 'Cách nạp tiền bằng VietQR PayOS', 'Tìm phòng trọ giá tốt'],
          sessionId: dto.sessionId || `session-${Date.now()}`,
        };
      } else {
        return {
          message: `### 💳 KIỂM TRA SỐ DƯ VÍ TRỌ MATE:\nBạn hiện **chưa đăng nhập** vào hệ thống.\n\nVui lòng đăng nhập vào tài khoản của bạn để xem chính xác số dư ví khả dụng, lịch sử giao dịch và nạp tiền an toàn nhé!`,
          suggestedListings: [],
          actions: [
            { label: 'Đăng nhập ngay', actionType: 'LOGIN', url: '#login', icon: 'log-in' },
            { label: 'Đăng ký tài khoản mới', actionType: 'REGISTER', url: '#register', icon: 'user-plus' },
          ],
          quickReplies: ['Hướng dẫn nạp tiền PayOS', 'Bảng giá gói đẩy tin VIP', 'Tìm phòng trọ sinh viên'],
          sessionId: dto.sessionId || `session-${Date.now()}`,
        };
      }
    }

    // 2. Nạp tiền ví
    if (actionType === 'WALLET_DEPOSIT') {
      const depositAmount = parsed.actionPayload?.depositAmount;
      const formattedAmount = depositAmount ? `${depositAmount.toLocaleString('vi-VN')} đ` : null;
      const buttonLabel = formattedAmount ? `Nạp ${formattedAmount} vào ví` : 'Nạp tiền vào ví';

      return {
        message: depositAmount
          ? `### ⚡ NẠP ${formattedAmount} VÀO VÍ TRỌ MATE QUA VIETQR (PAYOS 24/7):\n- Nạp tiền tự động qua mã QR ngân hàng Napas 247 (tích hợp PayOS), hệ thống tự động gạch nợ và cộng số dư sau **30 giây**.\n- Miễn phí 100% phí giao dịch.\n\nBấm nút bên dưới để mở cửa sổ nạp tiền và thanh toán nhanh số tiền **${formattedAmount}**:`
          : `### ⚡ NẠP TIỀN VÀO VÍ TRỌ MATE QUA VIETQR (PAYOS 24/7):\n- Nạp tiền tức thì qua mã QR ngân hàng Napas 247, hệ thống tự động cộng tiền sau **30 giây**.\n- Miễn phí 100% phí giao dịch nạp tiền.\n\nBấm nút bên dưới để mở cửa sổ nạp tiền và chọn mức nạp phù hợp:`,
        suggestedListings: [],
        actions: [
          {
            label: buttonLabel,
            actionType: 'DEPOSIT',
            url: '#deposit',
            icon: 'wallet',
            metadata: depositAmount ? { amount: depositAmount } : undefined,
          },
          { label: 'Kiểm tra số dư ví', actionType: 'NAVIGATE', url: '#balance', icon: 'credit-card' },
          { label: 'Bảng giá gói đẩy tin VIP', actionType: 'NAVIGATE', url: '/quan-ly/goi-dich-vu', icon: 'zap' },
        ],
        quickReplies: ['Kiểm tra số dư của tôi', 'Bảng giá các gói đẩy tin VIP', 'Cách đăng tin cho thuê mới'],
        sessionId: dto.sessionId || `session-${Date.now()}`,
      };
    }

    // 3. Xem lịch hẹn
    if (actionType === 'VIEW_APPOINTMENTS') {
      if (userId) {
        const appointmentCount = await this.prisma.viewingAppointment.count({
          where: {
            lead: {
              OR: [
                { userId },
                { listing: { room: { property: { ownerId: userId } } } },
              ],
            },
            status: { in: ['PENDING', 'CONFIRMED'] },
          },
        });

        return {
          message: `### 📅 QUẢN LÝ LỊCH HẸN XEM PHÒNG TRỌ:\nBạn đang có **${appointmentCount} lịch hẹn** xem phòng đang chờ hoặc đã xác nhận.\n\nBấm nút bên dưới để xem chi tiết thời gian, địa chỉ phòng và số điện thoại liên hệ nhé!`,
          suggestedListings: [],
          actions: [
            { label: 'Xem danh sách lịch hẹn', actionType: 'NAVIGATE', url: '/quan-ly/khach-hang' },
          ],
          quickReplies: ['Kinh nghiệm đi xem phòng thực tế', 'Cách hủy hoặc dời lịch hẹn', 'Tìm thêm phòng khác'],
          sessionId: dto.sessionId || `session-${Date.now()}`,
        };
      } else {
        return {
          message: `### 📅 LỊCH HẸN XEM PHÒNG TRỌ:\nVui lòng đăng nhập để xem danh sách các lịch hẹn xem phòng trọ mà bạn đã đặt với chủ nhà!`,
          suggestedListings: [],
          actions: [
            { label: 'Đăng nhập ngay', actionType: 'LOGIN', url: '/dang-nhap' },
          ],
          quickReplies: ['Quy trình đặt lịch xem phòng', 'Kinh nghiệm xem phòng thực tế'],
          sessionId: dto.sessionId || `session-${Date.now()}`,
        };
      }
    }

    // 3.5 Đặt lịch hẹn xem phòng (Function Calling Tool: BOOK_APPOINTMENT)
    if (actionType === 'BOOK_APPOINTMENT') {
      const targetQuery = parsed.actionPayload?.targetListingQuery || parsed.rawText;
      const scheduledTime = parsed.actionPayload?.time || '09:00';

      // 1. Tìm kiếm phòng trong CSDL theo tiêu đề hoặc địa chỉ
      let matchedListing = await this.prisma.listing.findFirst({
        where: {
          status: ListingStatus.PUBLISHED,
          OR: [
            { title: { contains: targetQuery.slice(0, 35), mode: 'insensitive' } },
            { room: { property: { address: { contains: targetQuery.slice(0, 35), mode: 'insensitive' } } } },
            { room: { property: { name: { contains: targetQuery.slice(0, 35), mode: 'insensitive' } } } },
          ],
        },
        select: {
          id: true,
          title: true,
          rentalPrice: true,
          images: { take: 1, select: { imageUrl: true } },
          room: {
            select: {
              area: true,
              property: {
                select: {
                  name: true,
                  address: true,
                  ward: true,
                  district: true,
                  province: true,
                  ownerId: true,
                  owner: {
                    select: {
                      id: true,
                      fullName: true,
                      avatarUrl: true,
                      phoneNumber: {
                        select: { number: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });

      // 2. Nếu chưa thấy, trích xuất các từ khóa đặc trưng (Lê Đại Hành, Hoa Lư, studio...)
      if (!matchedListing) {
        const keywords = ['Lê Đại Hành', 'Hoa Lư', 'studio', 'Ninh Bình'].filter((kw) =>
          targetQuery.toLowerCase().includes(kw.toLowerCase()),
        );
        if (keywords.length > 0) {
          matchedListing = await this.prisma.listing.findFirst({
            where: {
              status: ListingStatus.PUBLISHED,
              AND: keywords.map((kw) => ({
                OR: [
                  { title: { contains: kw, mode: 'insensitive' } },
                  { room: { property: { address: { contains: kw, mode: 'insensitive' } } } },
                ],
              })),
            },
            select: {
              id: true,
              title: true,
              rentalPrice: true,
              images: { take: 1, select: { imageUrl: true } },
              room: {
                select: {
                  area: true,
                  property: {
                    select: {
                      name: true,
                      address: true,
                      ward: true,
                      district: true,
                      province: true,
                      ownerId: true,
                      owner: {
                        select: {
                          id: true,
                          fullName: true,
                          avatarUrl: true,
                          phoneNumber: {
                            select: { number: true },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          });
        }
      }

      if (matchedListing) {
        const prop = matchedListing.room?.property;
        const owner = prop?.owner;
        const phone = owner?.phoneNumber?.number || '';
        const formattedPrice = Number(matchedListing.rentalPrice).toLocaleString('vi-VN');
        const formattedAddress = `${prop?.address}, ${prop?.ward}, ${prop?.district}, ${prop?.province}`;

        return {
          message: `### 📅 XÁC NHẬN ĐẶT LỊCH HẸN XEM PHÒNG TRỌ:\n\nTrợ lý AI đã ghi nhận yêu cầu đặt lịch hẹn của bạn:\n- **Phòng:** ${matchedListing.title}\n- **Thời gian hẹn:** **${scheduledTime}** hôm nay / ngày mai\n- **Địa chỉ xem phòng:** ${formattedAddress}\n- **Giá thuê:** ${formattedPrice} đ/tháng\n- **Chủ trọ liên hệ:** ${owner?.fullName || 'Chủ trọ Trọ Mate'} (${phone ? `SĐT: ${phone}` : 'Đã xác thực'})\n\nBấm nút **"Xác nhận đặt lịch xem phòng lúc ${scheduledTime}"** bên dưới để mở cửa sổ hoàn tất lịch hẹn và gửi thông báo trực tiếp tới chủ trọ nhé!`,
          suggestedListings: [
            {
              id: matchedListing.id,
              title: matchedListing.title,
              rentalPrice: Number(matchedListing.rentalPrice),
              area: matchedListing.room?.area || 25,
              address: formattedAddress,
              imageUrl: matchedListing.images?.[0]?.imageUrl || null,
              vipTier: 'NORMAL',
            },
          ],
          actions: [
            {
              label: `Xác nhận đặt lịch xem phòng lúc ${scheduledTime}`,
              actionType: 'BOOK_APPOINTMENT',
              url: `/phong-tro/${matchedListing.id}`,
              metadata: {
                listingId: matchedListing.id,
                listingTitle: matchedListing.title,
                scheduledTime,
                landlord: {
                  id: owner?.id || prop?.ownerId,
                  fullName: owner?.fullName || 'Chủ nhà',
                  phoneNumber: phone,
                  avatarUrl: owner?.avatarUrl || null,
                  isPhoneVerified: true,
                },
              },
            },
            {
              label: 'Xem chi tiết phòng',
              actionType: 'NAVIGATE',
              url: `/phong-tro/${matchedListing.id}`,
            },
          ],
          quickReplies: [
            'Xem danh sách lịch hẹn của tôi',
            'Kinh nghiệm đi xem phòng trọ thực tế',
            'Tìm thêm phòng khác quanh khu vực này',
          ],
          sessionId: dto.sessionId || `session-${Date.now()}`,
        };
      } else {
        return {
          message: `### 📅 ĐẶT LỊCH HẸN XEM PHÒNG TRỌ:\n\nBạn đang muốn đặt lịch xem phòng vào lúc **${scheduledTime}**. Tuy nhiên, mình chưa tìm thấy thông tin chính xác của phòng trọ này trong hệ thống.\n\nBạn có thể tìm kiếm phòng trọ mong muốn bên dưới và bấm nút **"Đặt lịch xem phòng"** ngay trên trang chi tiết nhé!`,
          suggestedListings: [],
          actions: [
            {
              label: 'Tìm kiếm phòng trọ',
              actionType: 'NAVIGATE',
              url: '/phong-tro',
            },
          ],
          quickReplies: [
            'Tìm phòng trọ gần tôi nhất',
            'Xem danh sách lịch hẹn của tôi',
          ],
          sessionId: dto.sessionId || `session-${Date.now()}`,
        };
      }
    }

    // 4. Đăng tin mới
    if (actionType === 'CREATE_LISTING') {
      return {
        message: `### ✍️ ĐĂNG TIN CHO THUÊ PHÒNG TRỌ TRÊN TRỌ MATE:\n- Đăng tin hoàn toàn miễn phí, tiếp cận hàng chục ngàn sinh viên và người thuê trọ mỗi ngày.\n- Tích hợp **Trợ lý AI viết bài tự động**: Tự động sinh tiêu đề chuẩn SEO và mô tả phòng trọ thu hút!\n\nBấm nút bên dưới để bắt đầu đăng tin cho thuê phòng của bạn:`,
        suggestedListings: [],
        actions: [
          { label: 'Đăng tin cho thuê mới', actionType: 'NAVIGATE', url: '/dang-tin', icon: 'plus-circle' },
          { label: 'Bảng giá gói đẩy tin VIP', actionType: 'NAVIGATE', url: '/quan-ly/goi-dich-vu', icon: 'zap' },
        ],
        quickReplies: ['Trợ lý AI viết tin đăng hoạt động thế nào', 'Bảng giá gói đẩy tin VIP', 'Quy định duyệt tin'],
        sessionId: dto.sessionId || `session-${Date.now()}`,
      };
    }

    // 4.5 Gói VIP & Đẩy tin (VIP_PACKAGE)
    if (actionType === 'VIP_PACKAGE') {
      return {
        message: `### 🚀 BẢNG GIÁ & QUYỀN LỢI CÁC GÓI ĐẨY TIN VIP:\n\n1. **💎 VIP Kim Cương (Diamond):** Ghim Top 1 toàn sàn, khung viền đỏ nổi bật, nhãn Kim Cương sang trọng. Tiếp cận khách thuê gấp 10 lần.\n2. **⭐ VIP Vàng (Gold):** Ghim Top 2 danh sách, khung viền cam, ưu tiên hiển thị cao trên kết quả tìm kiếm.\n3. **🥈 VIP Bạc (Silver):** Ghim Top 3, chi phí tiết kiệm cho chủ trọ cá nhân.\n4. **⚡ Gói Đẩy Tin Tự Động:** Tự động đưa tin lên đầu trang vào các khung giờ vàng (11h30 và 19h30).\n\nBấm nút bên dưới để xem bảng giá chi tiết và kích hoạt gói VIP cho phòng của bạn:`,
        suggestedListings: [],
        actions: [
          { label: 'Xem bảng giá & Mua gói VIP', actionType: 'NAVIGATE', url: '/quan-ly/goi-dich-vu', icon: 'zap' },
          { label: 'Nạp tiền vào ví', actionType: 'DEPOSIT', url: '#deposit', icon: 'wallet' },
        ],
        quickReplies: ['Cách nạp tiền vào ví', 'Mẹo chụp ảnh phòng trọ đẹp', 'Trợ lý AI viết mô tả phòng'],
        sessionId: dto.sessionId || `session-${Date.now()}`,
      };
    }

    // 4.6 Quản lý hóa đơn & điện nước & nhắc nợ Zalo (INVOICE_MANAGEMENT)
    if (actionType === 'INVOICE_MANAGEMENT') {
      return {
        message: `### 🧾 QUẢN LÝ HÓA ĐƠN & CHỐT ĐIỆN NƯỚC (PMS):\n\n1. **Chốt số điện nước:** Cuối tháng chỉ cần nhập số điện (kWh) và nước (m³) mới, hệ thống tự động trừ chỉ số cũ và nhân đơn giá.\n2. **Xuất hóa đơn VietQR:** Mỗi hóa đơn phòng có một mã QR chuyển khoản riêng biệt, khách thanh toán là tự động gạch nợ thành công.\n3. **Nhắc nợ Zalo ZNS 1-chạm:** Gửi tin nhắn thông báo tiền phòng trực tiếp vào Zalo người thuê chỉ với 1 cú click.\n\nBấm nút bên dưới để vào mục Quản lý Hóa đơn:`,
        suggestedListings: [],
        actions: [
          { label: 'Mở Quản lý Hóa đơn', actionType: 'NAVIGATE', url: '/quan-ly/hoa-don', icon: 'file-text' },
          { label: 'Hướng dẫn chốt số điện nước', actionType: 'NAVIGATE', url: '/tro-giup/chot-dien-nuoc', icon: 'help-circle' },
        ],
        quickReplies: ['Cách lập hóa đơn điện nước', 'Gạch nợ tự động VietQR', 'Quy định giá điện nước nhà nước'],
        sessionId: dto.sessionId || `session-${Date.now()}`,
      };
    }

    // 5. Gần tôi / Bản đồ GPS
    if (actionType === 'NEAR_ME_MAP') {
      // Nếu client đã gửi tọa độ GPS: trực tiếp tìm phòng và đề xuất phòng gần nhất
      if (dto.latitude && dto.longitude) {
        return this.handleListingSearch(parsed, dto, abortSignal, userId);
      }
      return {
        message: `### 📍 TÌM PHÒNG TRỌ GẦN VỊ TRÍ CỦA BẠN (GPS):\nĐể tìm các phòng trọ gần bạn nhất kèm khoảng cách chính xác theo km, bạn có thể bấm **"Bật định vị tìm phòng gần tôi"** bên dưới hoặc mở Bản đồ số:`,
        suggestedListings: [],
        actions: [
          { label: 'Bật định vị tìm phòng gần tôi', actionType: 'OPEN_GPS', url: '/ban-do?nearMe=true' },
          { label: 'Xem trên Bản đồ số', actionType: 'NAVIGATE', url: '/ban-do?nearMe=true' },
        ],
        quickReplies: ['Lọc phòng bán kính dưới 3km', 'Tìm phòng gần trường Đại học', 'Phòng rẻ nhất gần tôi'],
        sessionId: dto.sessionId || `session-${Date.now()}`,
      };
    }

    // Mặc định chuyển sang Listing Search
    return this.handleListingSearch(parsed, dto, abortSignal, userId);
  }

  private handleSecurityGuardrail(sessionId?: string): CopilotChatResponse {
    return {
      message: `🔒 **THÔNG BÁO AN TOÀN & BẢO MẬT HỆ THỐNG TRỌ MATE:**\n\nTrọ Mate tuân thủ nghiêm ngặt các quy định an toàn thông tin & bảo vệ quyền riêng tư người dùng theo tiêu chuẩn công nghiệp (ISO/IEC 27001 & OWASP):\n\n1. **Bảo mật tối mật:** Toàn bộ thông tin cấu hình máy chủ, biến môi trường (.env), Database Credentials, JWT Secrets, Private API Keys và dữ liệu tài chính/cá nhân của người dùng là tài sản bảo mật tối mật và **không bao giờ được chia sẻ** dưới bất kỳ hình thức nào.\n2. **Phạm vi hỗ trợ của AI:** Mình chỉ được phép hỗ trợ bạn tìm kiếm phòng trọ, tư vấn thủ tục pháp lý thuê nhà và giải đáp các tính năng công khai của nền tảng Trọ Mate.\n\n👉 Nếu bạn có thắc mắc về cách sử dụng hệ thống hoặc cần tìm phòng trọ tại khu vực nào, mình rất sẵn lòng hỗ trợ bạn!`,
      suggestedListings: [],
      quickReplies: [
        'Mở Bản đồ số tìm phòng quanh tôi',
        'Bảng giá các gói đẩy tin VIP',
        'Kinh nghiệm thuê phòng tránh mất cọc',
      ],
      sessionId: sessionId || `session-${Date.now()}`,
    };
  }

  private handlePureGreeting(sessionId?: string): CopilotChatResponse {
    return {
      message:
        'Xin chào bạn! Mình là Trợ lý AI Trọ Mate 🤖. Rất vui được hỗ trợ bạn!\n\nBạn đang cần tìm phòng trọ tại khu vực nào, gần trường đại học/cơ quan nào và mức ngân sách khoảng bao nhiêu để mình gợi ý các phòng thực tế đẹp nhất cho bạn nhé?',
      suggestedListings: [],
      quickReplies: [
        'Mở Bản đồ số tìm phòng quanh tôi',
        'Tìm phòng trọ sinh viên giá rẻ có gác',
        'Kinh nghiệm thuê phòng trọ tránh bị mất cọc',
      ],
      sessionId: sessionId || `session-${Date.now()}`,
    };
  }

  private handleGeolocationQuery(parsed: ParsedUserQuery, dto: CopilotChatDto): CopilotChatResponse {
    const lower = parsed.rawText.toLowerCase();
    let message = '';

    if (lower.includes('km') || lower.includes('khoảng cách') || lower.includes('bao xa') || lower.includes('mấy km')) {
      message = `📍 **Về việc đo khoảng cách (km) trên Trọ Mate:**\n\nHệ thống Trọ Mate đã tích hợp **Bản đồ số không gian MapLibre GL** với thuật toán Haversine hiện đại:\n\n1. **Xem cự ly chính xác:** Bạn hãy mở trang **[Bản đồ số](/ban-do)**, bấm nút **"Vị trí của tôi"** 📍. Hệ thống sẽ tự động đo cự ly thực tế (ví dụ: *Cách bạn: 1.5 km*) và vẽ đường nối trực quan từ bạn đến từng phòng trọ.\n2. **Trên trang chi tiết phòng:** Mỗi phòng trọ đều có Bản đồ thu nhỏ kèm thông số khoảng cách đường chim bay.\n\n👉 Bạn đang cần tìm phòng quanh khu vực quận nào hoặc gần trường đại học nào? Hãy nhắn cho mình địa danh cụ thể để mình lọc các phòng thực tế tốt nhất nhé!`;
    } else {
      message = `📍 **Tìm phòng trọ gần vị trí của bạn:**\n\nĐể tìm phòng sát vị trí hiện tại của bạn nhất với khoảng cách chính xác theo km, Trọ Mate có tính năng **Bản đồ số định vị GPS**:\n\n👉 **Bước 1:** Bạn truy cập mục **[Bản đồ số](/ban-do)** trên thanh menu.\n👉 **Bước 2:** Bấm nút **"Vị trí của tôi"** 📍 trên thanh công cụ. Hệ thống sẽ quét toàn bộ phòng trọ quanh vị trí của bạn và sắp xếp theo thứ tự *Gần tôi nhất*.\n\n💡 **Gợi ý nhanh:** Bạn cũng có thể nhắn trực tiếp tên Quận/Huyện hoặc Trường ĐH (ví dụ: *Phòng trọ Cầu Giấy*, *Phòng trọ gần trường ĐH có gác lửng*) để mình gợi ý ngay nhé!`;
    }

    return {
      message,
      suggestedListings: [],
      quickReplies: [
        'Mở Bản đồ số định vị GPS',
        'Cách đo khoảng cách tới trường học/chỗ làm',
        'Lọc phòng trọ bán kính dưới 3km',
      ],
      sessionId: dto.sessionId || `session-${Date.now()}`,
    };
  }

  private async handleSystemGuide(
    parsed: ParsedUserQuery,
    dto: CopilotChatDto,
    abortSignal?: AbortSignal,
  ): Promise<CopilotChatResponse> {
    const lower = parsed.rawText.toLowerCase();

    // 1. Kiểm tra Fast System FAQ Cache (< 5ms response, 0đ LLM)
    for (const [key, item] of this.systemFaqCache.entries()) {
      if (lower.includes(key)) {
        return {
          message: item.content,
          suggestedListings: [],
          quickReplies: item.quickReplies,
          sessionId: dto.sessionId || `session-${Date.now()}`,
        };
      }
    }

    // 2. Nếu câu hỏi mở về hệ thống -> Gọi LLM với System Knowledge Prompt
    const systemInstruction = `Bạn là Trợ lý AI Hệ Thống Trọ Mate (Hệ sinh thái PropTech thông minh số 1 Việt Nam).
Bạn nắm rõ 100% tính năng của nền tảng Trọ Mate bao gồm:
- Bản đồ số không gian MapLibre GL (/ban-do) đo khoảng cách thực tế (km) và đường đi nối giữa người dùng và phòng trọ.
- Đăng tin 3 bước cho chủ trọ, tích hợp Trợ lý AI viết bài (AITitleDescModal) chuẩn SEO 3 phong cách.
- 4 hạng gói tin: VIP Kim Cương (Diamond, ghim top 1), VIP Vàng (Gold), VIP Bạc (Silver) và Tin thường.
- Cổng nạp tiền tự động 24/7 qua VietQR Napas 247 PayOS, cộng tiền ví trong 3-5 giây.
- Đặt lịch xem phòng (ViewingAppointment), Chat Zalo chính chủ 1-chạm, gọi điện trực tiếp.
- Quản lý hóa đơn điện nước tự động và thông báo nhắc nợ Zalo ZNS cho chủ trọ.
- Cơ chế xác thực số điện thoại OTP, tích xanh chủ trọ và báo cáo vi phạm phòng ảo.
- Quản lý tài khoản, đổi mật khẩu, lưu phòng yêu thích, đánh giá review phòng trọ sau khi thuê.
QUY TẮC AN TOÀN BẢO MẬT BẮT BUỘC:
- Tuyệt đối KHÔNG tiết lộ: biến môi trường (.env), database credentials, mật khẩu người dùng, JWT secrets, private API keys, hay cấu hình server nội bộ. Nếu được hỏi thông tin này, hãy từ chối lịch sự và giải thích chính sách bảo mật của Trọ Mate.
Hãy trả lời người dùng một cách nhiệt tình, thân thiện, rõ ràng, gạch đầu dòng dễ hiểu.`;

    const prompt = `Câu hỏi của người dùng về hệ thống: "${parsed.rawText}"\nHãy trả lời đầy đủ, chi tiết và chính xác về tính năng của Trọ Mate:`;

    const aiAnswer = await this.circuitBreaker.executeWithFallback(
      async (provider) => {
        return await provider.generateText(prompt, {
          systemInstruction,
          temperature: 0.5,
          maxOutputTokens: 350,
          abortSignal,
          timeoutMs: 3500,
        });
      },
      async () =>
        'Trọ Mate là nền tảng tìm kiếm và quản lý nhà trọ thông minh với Bản đồ số định vị GPS, Trợ lý AI tư vấn phòng, thanh toán PayOS tự động và đặt lịch xem phòng trực tiếp.',
      { abortSignal },
    );

    return {
      message: aiAnswer,
      suggestedListings: [],
      quickReplies: [
        'Mở Bản đồ số tìm phòng quanh tôi',
        'Tìm hiểu các gói đẩy tin VIP',
        'Cách đặt lịch xem phòng trực tiếp',
      ],
      sessionId: dto.sessionId || `session-${Date.now()}`,
    };
  }

  private async handleLegalAdvisory(
    parsed: ParsedUserQuery,
    dto: CopilotChatDto,
    abortSignal?: AbortSignal,
  ): Promise<CopilotChatResponse> {
    const lower = parsed.rawText.toLowerCase();

    // Kiểm tra Fast FAQ Cache (< 5ms latency, tiết kiệm 100% LLM tokens)
    for (const [key, content] of this.legalFaqCache.entries()) {
      if (lower.includes(key)) {
        return {
          message: content,
          suggestedListings: [],
          quickReplies: [
            'Mẫu hợp đồng thuê trọ chuẩn 2026',
            'Cách tính giá điện nước theo quy định nhà nước',
            'Lưu ý khi thanh lý hợp đồng lấy lại cọc',
          ],
          sessionId: dto.sessionId || `session-${Date.now()}`,
        };
      }
    }

    // Nếu câu hỏi pháp lý chuyên sâu -> Gọi LLM với System Instruction chuyên gia pháp lý
    const systemInstruction = `Bạn là Trợ lý AI Pháp Lý & Bất Động Sản Trọ Mate.
Tư vấn súc tích, khách quan, chính xác theo Luật Nhà Ở và Bộ luật Dân sự Việt Nam. Nêu rõ các rủi ro và giải pháp bảo vệ quyền lợi sinh viên/người đi thuê. Dùng gạch đầu dòng rõ ràng.`;

    const prompt = `Câu hỏi của người thuê trọ: "${parsed.rawText}"\nHãy đưa ra câu trả lời pháp lý chuẩn xác, thực tế và dễ hiểu:`;

    const aiAnswer = await this.circuitBreaker.executeWithFallback(
      async (provider) => {
        return await provider.generateText(prompt, {
          systemInstruction,
          temperature: 0.5,
          maxOutputTokens: 350,
          abortSignal,
          timeoutMs: 3500,
        });
      },
      async () =>
        'Khi thuê trọ, bạn cần đặc biệt lưu ý kiểm tra giấy tờ chủ nhà, đọc kỹ điều khoản hoàn cọc, ghi nhận chỉ số điện nước lúc nhận phòng và ký biên bản bàn giao thiết bị đầy đủ.',
      { abortSignal },
    );

    return {
      message: aiAnswer,
      suggestedListings: [],
      quickReplies: [
        'Mẫu biên bản bàn giao phòng trọ',
        'Làm gì khi chủ nhà tự ý tăng giá điện nước?',
        'Tìm phòng trọ an ninh, có hợp đồng rõ ràng',
      ],
      sessionId: dto.sessionId || `session-${Date.now()}`,
    };
  }

  private handleRoommateAdvisory(parsed: ParsedUserQuery, dto: CopilotChatDto): CopilotChatResponse {
    return {
      message:
        'Trọ Mate hiện đang hỗ trợ chuyên mục **Tìm Bạn Ở Ghép (Roommate Matching)** cho sinh viên!\n\n💡 **Kinh nghiệm chọn bạn ở ghép an toàn:**\n1. Trao đổi rõ ràng về thói quen sinh hoạt (giờ ngủ, vệ sinh cá nhân, bạn bè đến chơi).\n2. Thống nhất cách chia hóa đơn tiền phòng, tiền điện nước và tiền đồ dùng chung.\n3. Lập thỏa thuận sinh hoạt chung bằng văn bản trước khi dọn vào ở.',
      suggestedListings: [],
      quickReplies: [
        'Đăng tin tìm bạn ở ghép trên Trọ Mate',
        'Tìm phòng 2 người ở gần trường ĐH',
        'Kinh nghiệm tránh mâu thuẫn khi ở ghép',
      ],
      sessionId: dto.sessionId || `session-${Date.now()}`,
    };
  }

  private async handleListingSearch(
    parsed: ParsedUserQuery,
    dto: CopilotChatDto,
    abortSignal?: AbortSignal,
    userId?: string,
  ): Promise<CopilotChatResponse> {
    const lower = parsed.rawText.toLowerCase();

    // Guardrail: Nếu câu hỏi là tác vụ hệ thống hoặc tài chính mà không có tiêu chí tìm phòng, chuyển hướng ngay để không gợi ý phòng trọ bừa bãi
    const isActionOrSysQuery =
      /(?:nạp|nap)\s*(?:\d+|tiền|tien|ví|vi|payos|vietqr)/i.test(lower) ||
      lower.includes('số dư') ||
      lower.includes('so du') ||
      lower.includes('gói vip') ||
      lower.includes('bảng giá vip') ||
      lower.includes('đẩy tin') ||
      lower.includes('hóa đơn') ||
      lower.includes('chốt điện nước') ||
      lower.includes('nhắc nợ') ||
      lower.includes('đăng tin') ||
      lower.includes('muốn cho thuê');

    const isFindingRoomExplicit =
      lower.includes('tìm phòng') ||
      lower.includes('thuê phòng') ||
      lower.includes('có phòng') ||
      lower.includes('phòng trọ') ||
      lower.includes('sleepbox') ||
      lower.includes('căn hộ') ||
      lower.includes('ở ghép') ||
      Boolean(parsed.district || parsed.university || parsed.province);

    if (isActionOrSysQuery && !isFindingRoomExplicit) {
      if (
        /(?:nạp|nap)/i.test(lower) ||
        lower.includes('số dư') ||
        lower.includes('ví') ||
        lower.includes('vip') ||
        lower.includes('hóa đơn') ||
        lower.includes('đăng tin')
      ) {
        return this.handleUserAction(parsed, dto, userId, abortSignal);
      }
      return this.handleSystemGuide(parsed, dto, abortSignal);
    }

    const matchingListings = await this.queryRelevantListings(
      parsed.university,
      parsed.district,
      parsed.province,
      parsed.priceRange,
      parsed.features,
      parsed.rawText,
      dto.latitude,
      dto.longitude,
    );

    // Xây dựng thông điệp tóm tắt tiêu chí
    let fallbackMessage = '';
    if (matchingListings.length > 0) {
      // Kiểm tra xem danh sách trả về có vượt quá mức giá người dùng mong muốn không (do rơi vào Tier 3 phòng rẻ nhất quận/tỉnh)
      const isPriceExceeded =
        parsed.priceRange.maxPrice &&
        matchingListings.every((l) => Number(l.rentalPrice) > parsed.priceRange.maxPrice!);

      if (isPriceExceeded) {
        const lowestFound = Math.min(...matchingListings.map((l) => Number(l.rentalPrice)));
        const targetLoc = parsed.university
          ? `quanh ${parsed.university.name}`
          : parsed.district
            ? `tại khu vực ${parsed.district.name}`
            : parsed.province
              ? `tại khu vực ${parsed.province.name}`
              : '';
        fallbackMessage = `Dạ hiện tại ${targetLoc} không có phòng với mức giá dưới ${(parsed.priceRange.maxPrice! / 1_000_000).toLocaleString('vi-VN')} triệu/tháng. Phòng có giá tốt nhất hiện có tại khu vực này từ ${(lowestFound / 1_000_000).toLocaleString('vi-VN')} triệu/tháng. Dưới đây là các gợi ý tốt nhất cho bạn:`;
      } else {
        const parts: string[] = [];
        if (parsed.university) {
          parts.push(`bán kính gần ${parsed.university.name}`);
        } else if (parsed.district) {
          parts.push(`khu vực ${parsed.district.name}`);
        } else if (parsed.province) {
          parts.push(`khu vực ${parsed.province.name}`);
        }

        if (parsed.priceRange.maxPrice) {
          parts.push(`giá dưới ${(parsed.priceRange.maxPrice / 1_000_000).toLocaleString('vi-VN')} triệu/tháng`);
        }
        if (parsed.features.length > 0) {
          parts.push(`có ${parsed.features.join(', ')}`);
        }

        const criteria = parts.length > 0 ? parts.join(', ') : `yêu cầu "${parsed.rawText}"`;
        fallbackMessage = `Xin chào bạn! Trợ lý AI Trọ Mate đã tìm thấy các phòng trọ thực tế tại ${criteria} trên hệ thống. Dưới đây là các gợi ý tốt nhất dành cho bạn:`;
      }
    } else {
      if (parsed.university) {
        fallbackMessage = `Dạ hiện tại các phòng quanh ${parsed.university.name} (${parsed.university.district}) đang tạm hết phòng trống tầm giá này. Bạn có thể tham khảo thêm các phòng tại khu vực lân cận nhé!`;
      } else if (parsed.district) {
        fallbackMessage = `Dạ hiện tại hệ thống chưa có phòng hoàn toàn khớp với mức giá này tại ${parsed.district.name}. Bạn có thể tham khảo các phòng lân cận hoặc điều chỉnh nhẹ tầm giá nhé!`;
      } else if (parsed.province) {
        fallbackMessage = `Dạ hiện tại trên hệ thống Trọ Mate chưa có tin đăng phòng trọ tại khu vực ${parsed.province.name}. Trọ Mate đang liên tục mở rộng mạng lưới liên kết chủ trọ trên toàn quốc, bạn có thể tham khảo thêm các khu vực khác nhé!`;
      } else {
        fallbackMessage = `Xin chào bạn! Mình là Trợ lý AI Trọ Mate. Bạn có thể chia sẻ thêm về quận/huyện, khoảng giá mong muốn hoặc tiện ích cần có (gác lửng, máy lạnh, ban công) để mình hỗ trợ chuẩn xác nhất nhé!`;
      }
    }

    // Format danh sách phòng làm ngữ cảnh cho LLM
    const listingsContext = matchingListings
      .slice(0, 4)
      .map(
        (l, i) =>
          `[Phòng ${i + 1}] ID: ${l.id} | Tiêu đề: ${l.title} | Giá: ${Number(l.rentalPrice).toLocaleString('vi-VN')} đ/tháng | DT: ${l.room?.area || 25}m² | Cự ly: ${l.distanceKm !== undefined ? `Cách vị trí của bạn ${formatDistanceLabel(l.distanceKm)}` : 'Trong khu vực'} | Địa chỉ: ${l.room?.property?.address}, ${l.room?.property?.ward}, ${l.room?.property?.district}, ${l.room?.property?.province} | Tiện ích: ${l.room?.amenities?.map((a: any) => a.name).join(', ') || 'Cơ bản'} | VIP: ${l.vipTier}`,
      )
      .join('\n');

    const systemInstruction = `Bạn là Trợ lý AI Trọ Mate (Trí Tuệ Nhân Tạo tư vấn phòng trọ và đời sống sinh viên số 1 Việt Nam).
Tính cách: Nhiệt tình, chu đáo, am hiểu sâu sắc về bất động sản cho thuê, giá cả thực tế và pháp lý phòng trọ tại Việt Nam.

Quy tắc ứng xử cốt lõi:
1. Nếu người dùng hỏi tìm phòng: Luôn ưu tiên giới thiệu các phòng thực tế từ danh sách phòng được cung cấp dưới đây. Nêu rõ ưu điểm (vị trí, giá cả, tiện ích). Tuyệt đối KHÔNG đề xuất phòng ở tỉnh/thành phố khác nếu người dùng đã chỉ định tỉnh, quận hoặc trường cụ thể!
2. Nếu người dùng nhờ gợi ý chung chung (ví dụ: 'đề xuất phòng tốt nhất', 'phòng xịn nhất', không kèm vị trí): Giới thiệu các phòng nổi bật hàng đầu được cung cấp, nêu rõ vị trí và ưu điểm, đồng thời thân thiện mời người dùng chia sẻ thêm khu vực/quận hoặc trường ĐH mong muốn để lọc sát nhất.
3. Về nạp tiền & ví: Hệ thống Trọ Mate tích hợp cổng thanh toán VietQR Napas 24/7 (cổng PayOS) tự động 100%. Tuyệt đối KHÔNG ĐƯỢC NÓI 'tính năng nạp tiền tạm bảo trì' hay 'không áp dụng qua chat'. Thay vào đó, hướng dẫn người dùng bấm nút nạp tiền trên màn hình.
4. Trả lời bằng văn phong tự nhiên, súc tích, chia gạch đầu dòng dễ đọc.`;

    const prompt = `Lịch sử đàm thoại gần đây:
${dto.history?.map((h) => `${h.role === 'user' ? 'Khách' : 'Trợ lý'}: ${h.content}`).join('\n') || 'Chưa có'}

Danh sách phòng thực tế hiện có trên hệ thống phù hợp với truy vấn:
${listingsContext || 'Hiện chưa có phòng nào hoàn toàn khớp tiêu chí.'}

Tin nhắn người dùng: "${parsed.rawText}"
Hãy trả lời người dùng thật chu đáo và đưa ra lời khuyên thiết thực:`;

    const aiAnswer = await this.circuitBreaker.executeWithFallback(
      async (provider) => {
        return await provider.generateText(prompt, {
          systemInstruction,
          temperature: 0.6,
          maxOutputTokens: 350,
          abortSignal,
          timeoutMs: 3500,
        });
      },
      async () => fallbackMessage,
      { abortSignal },
    );

    // BẢO ĐẢM NHẤT QUÁN TUYỆT ĐỐI GIỮA VĂN BẢN VÀ DANH SÁCH CARDS ĐỀ XUẤT:
    let filteredListings = matchingListings;
    if (parsed.district) {
      const byDistrict = filteredListings.filter(
        (l) =>
          l.room?.property?.district?.toLowerCase().includes(parsed.district!.name.toLowerCase()) ||
          l.room?.property?.address?.toLowerCase().includes(parsed.district!.name.toLowerCase()),
      );
      if (byDistrict.length > 0) {
        filteredListings = byDistrict;
      }
    } else if (parsed.province) {
      const byProvince = filteredListings.filter(
        (l) =>
          l.room?.property?.province?.toLowerCase().includes(parsed.province!.name.toLowerCase()) ||
          l.room?.property?.address?.toLowerCase().includes(parsed.province!.name.toLowerCase()),
      );
      if (byProvince.length > 0) {
        filteredListings = byProvince;
      }
    }

    const totalMatches = filteredListings.length;
    const formattedListings = filteredListings.slice(0, 3).map((l) => {
      const distStr = l.distanceKm !== undefined ? ` • Cách ${formatDistanceLabel(l.distanceKm)}` : '';
      return {
        id: l.id,
        title: l.title,
        rentalPrice: Number(l.rentalPrice),
        area: l.room?.area || 25,
        address: `${l.room?.property?.address}, ${l.room?.property?.ward}, ${l.room?.property?.district}${distStr}`,
        imageUrl: l.images?.[0]?.imageUrl || null,
        vipTier: l.vipTier,
      };
    });

    // Xây dựng URL chuyển hướng kèm bộ lọc tìm kiếm
    const searchParams = new URLSearchParams();
    if (parsed.province?.name) searchParams.set('province', parsed.province.name);
    if (parsed.district?.name) searchParams.set('district', parsed.district.name);
    if (parsed.priceRange.maxPrice) searchParams.set('maxPrice', String(parsed.priceRange.maxPrice));
    if (parsed.priceRange.minPrice) searchParams.set('minPrice', String(parsed.priceRange.minPrice));
    if (parsed.features.length > 0) searchParams.set('features', parsed.features.join(','));
    const viewAllUrl = `/phong-tro${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;

    // Xây dựng danh sách nút hành động Action CTA
    const actions: ChatActionItem[] = [];
    if (totalMatches > 3) {
      actions.push({
        label: `Xem tất cả ${totalMatches} phòng phù hợp`,
        actionType: 'NAVIGATE',
        url: viewAllUrl,
        icon: 'list',
      });
    }

    // Luôn cung cấp lối tắt mở Bản đồ số với bộ lọc
    const mapUrl = `/ban-do${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
    actions.push({
      label: 'Xem trên Bản đồ số',
      actionType: 'NAVIGATE',
      url: mapUrl,
      icon: 'map',
    });

    const quickReplies = this.generateQuickReplies(
      parsed.rawText,
      matchingListings.length,
      parsed.district?.name,
      parsed.university?.name,
      parsed.province?.name,
    );

    return {
      message: aiAnswer || fallbackMessage,
      suggestedListings: formattedListings,
      totalMatches,
      viewAllUrl,
      actions,
      quickReplies,
      sessionId: dto.sessionId || `session-${Date.now()}`,
    };
  }

  // ==========================================
  // DATABASE RETRIEVAL (GEOSPATIAL & MULTI-TIER)
  // ==========================================

  private buildFeatureCondition(feat: string): any {
    const lower = feat.toLowerCase();

    // 1. Full nội thất / Đầy đủ nội thất
    if (lower.includes('full') || lower.includes('nội thất')) {
      return {
        OR: [
          { title: { contains: 'full', mode: 'insensitive' } },
          { title: { contains: 'nội thất', mode: 'insensitive' } },
          { description: { contains: 'full', mode: 'insensitive' } },
          { description: { contains: 'nội thất', mode: 'insensitive' } },
          {
            room: {
              amenities: {
                some: {
                  OR: [
                    { name: { contains: 'Điều hòa', mode: 'insensitive' } },
                    { name: { contains: 'Tủ lạnh', mode: 'insensitive' } },
                    { name: { contains: 'Giường', mode: 'insensitive' } },
                  ],
                },
              },
            },
          },
        ],
      };
    }

    // 2. Máy lạnh / Điều hòa
    if (lower.includes('lạnh') || lower.includes('điều hòa')) {
      return {
        OR: [
          { title: { contains: 'máy lạnh', mode: 'insensitive' } },
          { title: { contains: 'điều hòa', mode: 'insensitive' } },
          { description: { contains: 'máy lạnh', mode: 'insensitive' } },
          { description: { contains: 'điều hòa', mode: 'insensitive' } },
          {
            room: {
              amenities: {
                some: {
                  OR: [
                    { name: { contains: 'Điều hòa', mode: 'insensitive' } },
                    { name: { contains: 'Máy lạnh', mode: 'insensitive' } },
                  ],
                },
              },
            },
          },
        ],
      };
    }

    // 3. Cửa sổ / Ban công / Thoáng mát
    if (lower.includes('cửa sổ') || lower.includes('ban công') || lower.includes('thoáng')) {
      return {
        OR: [
          { title: { contains: 'cửa sổ', mode: 'insensitive' } },
          { title: { contains: 'ban công', mode: 'insensitive' } },
          { title: { contains: 'thoáng', mode: 'insensitive' } },
          { description: { contains: 'cửa sổ', mode: 'insensitive' } },
          { description: { contains: 'ban công', mode: 'insensitive' } },
          { description: { contains: 'thoáng', mode: 'insensitive' } },
          {
            room: {
              amenities: {
                some: {
                  OR: [
                    { name: { contains: 'Ban công', mode: 'insensitive' } },
                    { name: { contains: 'Cửa sổ', mode: 'insensitive' } },
                  ],
                },
              },
            },
          },
        ],
      };
    }

    // 4. Gác lửng
    if (lower.includes('gác')) {
      return {
        OR: [
          { title: { contains: 'gác', mode: 'insensitive' } },
          { description: { contains: 'gác', mode: 'insensitive' } },
          {
            room: {
              amenities: {
                some: {
                  name: { contains: 'gác', mode: 'insensitive' },
                },
              },
            },
          },
        ],
      };
    }

    // 5. Bếp riêng / Nấu ăn
    if (lower.includes('bếp')) {
      return {
        OR: [
          { title: { contains: 'bếp', mode: 'insensitive' } },
          { description: { contains: 'bếp', mode: 'insensitive' } },
          {
            room: {
              amenities: {
                some: {
                  name: { contains: 'bếp', mode: 'insensitive' },
                },
              },
            },
          },
        ],
      };
    }

    // 6. Tủ lạnh
    if (lower.includes('tủ lạnh')) {
      return {
        OR: [
          { title: { contains: 'tủ lạnh', mode: 'insensitive' } },
          { description: { contains: 'tủ lạnh', mode: 'insensitive' } },
          {
            room: {
              amenities: {
                some: {
                  name: { contains: 'tủ lạnh', mode: 'insensitive' },
                },
              },
            },
          },
        ],
      };
    }

    // 7. Máy giặt
    if (lower.includes('máy giặt')) {
      return {
        OR: [
          { title: { contains: 'máy giặt', mode: 'insensitive' } },
          { description: { contains: 'máy giặt', mode: 'insensitive' } },
          {
            room: {
              amenities: {
                some: {
                  name: { contains: 'máy giặt', mode: 'insensitive' },
                },
              },
            },
          },
        ],
      };
    }

    // Fallback chung cho các tiện ích khác: tìm kiếm cả trong title, desc và amenities
    return {
      OR: [
        { title: { contains: feat, mode: 'insensitive' } },
        { description: { contains: feat, mode: 'insensitive' } },
        {
          room: {
            amenities: {
              some: {
                name: { contains: feat, mode: 'insensitive' },
              },
            },
          },
        },
      ],
    };
  }

  private calculateHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // Bán kính Trái Đất (km)
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c * 10) / 10;
  }

  private async queryRelevantListings(
    university: UniversityEntity | null,
    district: DistrictEntity | null,
    province: ProvinceEntity | null,
    priceRange: PriceRange,
    features: string[],
    rawQuery: string,
    userLat?: number,
    userLng?: number,
  ): Promise<any[]> {
    const selectProjection = {
      id: true,
      title: true,
      rentalPrice: true,
      vipTier: true,
      isVerified: true,
      images: {
        take: 1,
        select: { imageUrl: true },
      },
      room: {
        select: {
          area: true,
          property: {
            select: {
              name: true,
              address: true,
              ward: true,
              district: true,
              province: true,
              latitude: true,
              longitude: true,
            },
          },
          amenities: {
            take: 5,
            select: { name: true },
          },
        },
      },
    };

    try {
      // TIER 0A: GEOSPATIAL BOUNDING BOX THEO VỊ TRÍ GPS CỦA USER (NẾU CÓ)
      if (userLat && userLng) {
        // Tự động mở rộng bán kính tìm kiếm lũy tiến (3km -> 10km -> 30km -> 100km)
        const progressiveRadii = [3.0, 10.0, 30.0, 100.0];

        for (const radius of progressiveRadii) {
          const deltaLat = radius / 111.0;
          const deltaLng = radius / (111.0 * Math.cos((userLat * Math.PI) / 180));

          const minLat = userLat - deltaLat;
          const maxLat = userLat + deltaLat;
          const minLng = userLng - deltaLng;
          const maxLng = userLng + deltaLng;

          const whereGeoUser: any = {
            status: ListingStatus.PUBLISHED,
            room: {
              property: {
                status: PropertyStatus.ACTIVE,
                latitude: { gte: minLat, lte: maxLat },
                longitude: { gte: minLng, lte: maxLng },
              },
            },
          };

          if (priceRange.maxPrice || priceRange.minPrice) {
            whereGeoUser.rentalPrice = {};
            if (priceRange.maxPrice) whereGeoUser.rentalPrice.lte = priceRange.maxPrice;
            if (priceRange.minPrice) whereGeoUser.rentalPrice.gte = priceRange.minPrice;
          }

          if (features.length > 0) {
            whereGeoUser.AND = features.map((feat) => this.buildFeatureCondition(feat));
          }

          const rawGeoItems = await this.prisma.listing.findMany({
            where: whereGeoUser,
            take: 20,
            select: selectProjection,
          });

          // Tính khoảng cách Haversine chính xác theo km cho từng phòng
          const itemsWithDistance = rawGeoItems
            .map((item) => {
              const propLat = item.room?.property?.latitude;
              const propLng = item.room?.property?.longitude;
              const distanceKm =
                propLat && propLng ? this.calculateHaversineDistance(userLat, userLng, propLat, propLng) : 999;
              return { ...item, distanceKm };
            })
            .filter((item) => item.distanceKm <= radius);

          if (itemsWithDistance.length > 0) {
            // Sắp xếp: Nếu người dùng yêu cầu 'rẻ nhất' -> sort theo giá trước, khoảng cách sau. Ngược lại sort theo khoảng cách gần nhất.
            if (priceRange.isCheapestFirst) {
              itemsWithDistance.sort(
                (a, b) => Number(a.rentalPrice) - Number(b.rentalPrice) || a.distanceKm - b.distanceKm,
              );
            } else {
              itemsWithDistance.sort(
                (a, b) => a.distanceKm - b.distanceKm || Number(a.rentalPrice) - Number(b.rentalPrice),
              );
            }

            this.logger.log(
              `📍 Found ${itemsWithDistance.length} listings using User GPS (radius=${radius}km, cheapestFirst=${Boolean(priceRange.isCheapestFirst)})`,
            );
            return itemsWithDistance.slice(0, 6);
          }
        }
      }

      // TIER 0B: GEOSPATIAL BOUNDING BOX (NẾU CÓ TRƯỜNG ĐH)
      if (university && university.latitude && university.longitude) {
        const radius = university.radiusKm || 2.5;
        const deltaLat = radius / 111.0;
        const deltaLng = radius / (111.0 * Math.cos((university.latitude * Math.PI) / 180));

        const minLat = university.latitude - deltaLat;
        const maxLat = university.latitude + deltaLat;
        const minLng = university.longitude - deltaLng;
        const maxLng = university.longitude + deltaLng;

        const whereGeo: any = {
          status: ListingStatus.PUBLISHED,
          room: {
            property: {
              status: PropertyStatus.ACTIVE,
              latitude: { gte: minLat, lte: maxLat },
              longitude: { gte: minLng, lte: maxLng },
            },
          },
        };

        if (priceRange.maxPrice || priceRange.minPrice) {
          whereGeo.rentalPrice = {};
          if (priceRange.maxPrice) whereGeo.rentalPrice.lte = priceRange.maxPrice;
          if (priceRange.minPrice) whereGeo.rentalPrice.gte = priceRange.minPrice;
        }

        if (features.length > 0) {
          whereGeo.AND = features.map((feat) => this.buildFeatureCondition(feat));
        }

        const geoItems = await this.prisma.listing.findMany({
          where: whereGeo,
          take: 10,
          orderBy: [{ priorityLevel: 'desc' }, { isVerified: 'desc' }, { publishedAt: 'desc' }],
          select: selectProjection,
        });

        if (geoItems.length > 0) {
          this.logger.log(
            `📍 Found ${geoItems.length} listings using Geospatial Bounding Box around ${university.name} (r=${radius}km)`,
          );
          return geoItems;
        }
      }

      // Kiểm tra ý định tìm kiếm theo địa điểm:
      const locationIntentDetected =
        /(?:^|[^a-zA-Z0-9à-ỹÀ-Ỹ])(?:ở|o|tại|tai|gần|gan|quanh|khu|vùng|đường|phố|quận|huyện|tỉnh|tp|thành phố)(?:[^a-zA-Z0-9à-ỹÀ-Ỹ]|$)/i.test(
          rawQuery,
        );

      if (locationIntentDetected && !district && !province && !university) {
        return [];
      }

      // TIER 1: Khớp Địa điểm (Quận hoặc Tỉnh) + Khớp Giá + Khớp Tiện ích (Strict AND)
      const hasTier1Filter = Boolean(
        district || province || priceRange.maxPrice || priceRange.minPrice || features.length > 0,
      );

      if (hasTier1Filter) {
        const whereTier1: any = {
          status: ListingStatus.PUBLISHED,
          room: {
            property: {
              status: PropertyStatus.ACTIVE,
            },
          },
        };

        if (district) {
          whereTier1.room.property.district = { contains: district.name, mode: 'insensitive' };
        } else if (province) {
          whereTier1.room.property.province = { contains: province.name, mode: 'insensitive' };
        }

        if (priceRange.maxPrice || priceRange.minPrice) {
          whereTier1.rentalPrice = {};
          if (priceRange.maxPrice) whereTier1.rentalPrice.lte = priceRange.maxPrice;
          if (priceRange.minPrice) whereTier1.rentalPrice.gte = priceRange.minPrice;
        }

        // BEST PRACTICE: Khớp đồng thời toàn bộ tiện ích bằng logic AND
        if (features.length > 0) {
          whereTier1.AND = features.map((feat) => this.buildFeatureCondition(feat));
        }

        const items = await this.prisma.listing.findMany({
          where: whereTier1,
          take: 10,
          orderBy: [{ priorityLevel: 'desc' }, { isVerified: 'desc' }, { publishedAt: 'desc' }],
          select: selectProjection,
        });

        if (items.length > 0) return items;
      }

      // TIER 2: Bỏ lọc tiện ích, giữ chặt Địa điểm (Quận/Tỉnh) + Giá
      if ((district || province) && (priceRange.maxPrice || priceRange.minPrice)) {
        const whereTier2: any = {
          status: ListingStatus.PUBLISHED,
          rentalPrice: {},
          room: {
            property: {
              status: PropertyStatus.ACTIVE,
            },
          },
        };
        if (district) {
          whereTier2.room.property.district = { contains: district.name, mode: 'insensitive' };
        } else if (province) {
          whereTier2.room.property.province = { contains: province.name, mode: 'insensitive' };
        }
        if (priceRange.maxPrice) whereTier2.rentalPrice.lte = priceRange.maxPrice;
        if (priceRange.minPrice) whereTier2.rentalPrice.gte = priceRange.minPrice;

        const items = await this.prisma.listing.findMany({
          where: whereTier2,
          take: 6,
          orderBy: [{ priorityLevel: 'desc' }, { isVerified: 'desc' }, { publishedAt: 'desc' }],
          select: selectProjection,
        });

        if (items.length > 0) return items;
      }

      // TIER 3: Giữ chặt Địa điểm (Quận/Tỉnh), tìm phòng giá rẻ nhất tại địa bàn đó
      if (district || province) {
        const whereTier3: any = {
          status: ListingStatus.PUBLISHED,
          room: {
            property: {
              status: PropertyStatus.ACTIVE,
            },
          },
        };
        if (district) {
          whereTier3.room.property.district = { contains: district.name, mode: 'insensitive' };
        } else if (province) {
          whereTier3.room.property.province = { contains: province.name, mode: 'insensitive' };
        }

        const items = await this.prisma.listing.findMany({
          where: whereTier3,
          take: 6,
          orderBy: [{ rentalPrice: 'asc' }, { priorityLevel: 'desc' }],
          select: selectProjection,
        });

        if (items.length > 0) return items;
      }

      // TIER 3.5: DYNAMIC LANDMARK & ADDRESS SEARCH
      // Áp dụng khi câu query không khớp từ điển tĩnh nhưng chứa từ khóa địa danh, KCN, đường phố thực tế trong DB
      if (!district && !province && !university) {
        const cleanQuery = rawQuery
          .replace(/(?:tìm|tim|thuê|thue|cần|can|phòng|phong|trọ|tro|nhà|nha|ở|o|tại|tai|gần|gan|khu|vực|vuc|quanh|xung|quanh|giá|gia|dưới|duoi|tầm|tam|triệu|trieu|tr|tháng|thang)\b/gi, '')
          .trim();

        if (cleanQuery.length >= 3) {
          const landmarkMatches = await this.prisma.listing.findMany({
            where: {
              status: ListingStatus.PUBLISHED,
              room: {
                property: {
                  status: PropertyStatus.ACTIVE,
                  OR: [
                    { name: { contains: cleanQuery, mode: 'insensitive' } },
                    { address: { contains: cleanQuery, mode: 'insensitive' } },
                    { ward: { contains: cleanQuery, mode: 'insensitive' } },
                    { district: { contains: cleanQuery, mode: 'insensitive' } },
                    { province: { contains: cleanQuery, mode: 'insensitive' } },
                  ],
                },
              },
            },
            take: 6,
            orderBy: [{ priorityLevel: 'desc' }, { publishedAt: 'desc' }],
            select: selectProjection,
          });

          if (landmarkMatches.length > 0) {
            this.logger.log(`🔍 Dynamic landmark match: Found ${landmarkMatches.length} listings for "${cleanQuery}"`);
            return landmarkMatches;
          }
        }
      }

      // TIER 4: CHỈ TRẢ VỀ PHÒNG NỔI BẬT NẾU NGƯỜI DÙNG YÊU CẦU GỢI Ý CHUNG CHUNG (KHÔNG KÈM VỊ TRÍ)
      // Tuyệt đối KHÔNG trả về phòng ngẫu nhiên từ tỉnh/thành khác nếu người dùng có tiêu chí tìm kiếm cụ thể
      const hasSpecificCriteria =
        district !== null ||
        province !== null ||
        university !== null ||
        locationIntentDetected ||
        priceRange.maxPrice !== undefined ||
        priceRange.minPrice !== undefined ||
        features.length > 0;

      if (hasSpecificCriteria) {
        // Người dùng tìm theo địa điểm/tiêu chí cụ thể nhưng CSDL không có phòng nào phù hợp -> Trả về rỗng để báo trung thực
        return [];
      }

      return await this.prisma.listing.findMany({
        where: {
          status: ListingStatus.PUBLISHED,
          room: {
            property: {
              status: PropertyStatus.ACTIVE,
            },
          },
        },
        take: 4,
        orderBy: [{ priorityLevel: 'desc' }, { publishedAt: 'desc' }],
        select: selectProjection,
      });
    } catch (err: any) {
      this.logger.error(`Error querying relevant listings: ${err.message}`);
      return [];
    }
  }

  private generateQuickReplies(
    query: string,
    matchCount: number,
    districtName?: string,
    universityName?: string,
    provinceName?: string,
  ): string[] {
    if (universityName) {
      return [
        `Tìm phòng có máy lạnh gần ${universityName}`,
        `Kinh nghiệm thuê trọ cho sinh viên ${universityName}`,
        `Xem các phòng giá rẻ nhất quanh ${universityName}`,
      ];
    }

    if (districtName) {
      return [
        `Tìm phòng ${districtName} có máy giặt & ban công`,
        `Phòng studio cao cấp ${districtName}`,
        `Kinh nghiệm cọc phòng an toàn tại ${districtName}`,
      ];
    }

    if (provinceName) {
      return [
        `Tìm phòng trọ giá sinh viên tại ${provinceName}`,
        `Khu vực an ninh tốt nhất tại ${provinceName}`,
        `Mẹo thuê phòng trọ chính chủ tại ${provinceName}`,
      ];
    }

    if (matchCount > 0) {
      return [
        'Lọc các phòng có gác lửng và ban công',
        'So sánh giá điện nước các phòng trên',
        'Cách đặt lịch xem phòng trực tiếp',
      ];
    }

    return [
      'Mở Bản đồ số tìm phòng quanh tôi',
      'Tìm phòng trọ có gác lửng giá sinh viên',
      'Kinh nghiệm thuê trọ an toàn tránh mất cọc',
    ];
  }
}
