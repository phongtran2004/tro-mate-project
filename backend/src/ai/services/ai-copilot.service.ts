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
    if (dto.history && dto.history.length > 0) {
      for (let i = dto.history.length - 1; i >= 0; i--) {
        const item = dto.history[i];
        if (item.role === 'user') {
          const prev = this.queryParser.parse(item.content);
          if (!parsed.university && prev.university) {
            parsed.university = prev.university;
            if (!parsed.district) parsed.district = prev.district;
            if (!parsed.province) parsed.province = prev.province;
          } else if (!parsed.district && prev.district) {
            parsed.district = prev.district;
            if (!parsed.province) parsed.province = prev.province;
          } else if (!parsed.province && prev.province) {
            parsed.province = prev.province;
          }
          if (!parsed.priceRange.maxPrice && prev.priceRange.maxPrice) {
            parsed.priceRange.maxPrice = prev.priceRange.maxPrice;
          }
          if (!parsed.priceRange.minPrice && prev.priceRange.minPrice) {
            parsed.priceRange.minPrice = prev.priceRange.minPrice;
          }
          if (parsed.features.length === 0 && prev.features.length > 0) {
            parsed.features = [...prev.features];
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

    // 1.5. Chitchat, Than thở hết tiền, nghèo, tâm sự cảm xúc (Emotion & Small Talk Guardrail)
    if (parsed.intent === QueryIntent.CHITCHAT_EMOTION) {
      return this.handleChitchatEmotion(parsed, dto, abortSignal);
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

    // 6.5. Tham chiếu căn phòng cụ thể từ đề xuất trước (Co-reference Resolution: phòng 1, phòng 2, phòng đó...)
    if (parsed.intent === QueryIntent.ROOM_REFERENCE) {
      return this.handleRoomReference(parsed, dto, abortSignal);
    }

    // 6.6. Dự toán chi phí sinh hoạt hàng tháng khi thuê trọ (Living Cost Advisor)
    if (parsed.intent === QueryIntent.COST_ESTIMATION) {
      return this.handleCostEstimation(parsed, dto, abortSignal);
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

  /**
   * Xử lý trò chuyện cảm xúc, tâm sự, than thở hết tiền/nghèo/cho tôi tiền hoặc hỏi danh tính bot (Tuyệt đối KHÔNG đính kèm thẻ phòng bừa bãi)
   */
  private async handleChitchatEmotion(
    parsed: ParsedUserQuery,
    dto: CopilotChatDto,
    abortSignal?: AbortSignal,
  ): Promise<CopilotChatResponse> {
    const lower = parsed.rawText.toLowerCase();

    // 1. Phản hồi trường hợp than hết tiền / nghèo / cho tôi tiền / hết tiền để nạp
    if (
      lower.includes('tiền') ||
      lower.includes('nghèo') ||
      lower.includes('cháy túi') ||
      lower.includes('viêm màng túi')
    ) {
      return {
        message: `Trọ Mate rất hiểu và đồng cảm với bạn! Chuyện "viêm màng túi" cuối tháng là tình cảnh quen thuộc của đời sinh viên và người đi làm tụi mình 😅.\n\n💡 **Một vài gợi ý thực tế để vượt qua giai đoạn này:**\n1. **Tạm hoãn các khoản chi chưa cần thiết:** Tự nấu ăn chung hoặc ăn cơm bình dân, hạn chế đi cà phê, mua sắm vài hôm.\n2. **Cân nhắc phương án ở ghép (Roommate):** Nếu chi phí phòng hiện tại quá cao, bạn có thể tìm bạn cùng phòng để chia đôi tiền nhà và tiền điện nước, giảm ngay 50% gánh nặng.\n3. **Tìm phòng phân khúc siêu tiết kiệm:** Trọ Mate có các phòng KTX sinh viên hoặc phòng giá rẻ chỉ từ **1.2 - 2.0 triệu/tháng** đã bao gồm trọn gói điện nước.\n\n💪 Cố lên bạn nhé, mọi chuyện rồi sẽ ổn thôi! Khi nào bạn cần tìm phòng trọ giá siêu rẻ hoặc tìm bạn ở ghép, cứ nhắn mình hỗ trợ nhé!`,
        suggestedListings: [],
        actions: [
          {
            label: 'Tìm bạn ở ghép (Chia đôi tiền)',
            actionType: 'NAVIGATE',
            url: '/phong-tro?roomType=ROOMMATE',
            icon: 'users',
          },
          {
            label: 'Xem phòng giá rẻ sinh viên',
            actionType: 'NAVIGATE',
            url: '/phong-tro?maxPrice=2000000',
            icon: 'tag',
          },
        ],
        quickReplies: [
          'Tìm phòng trọ giá dưới 2 triệu',
          'Kinh nghiệm tìm bạn ở ghép an toàn',
          'Mẹo tiết kiệm chi phí sinh hoạt khi ở trọ',
        ],
        sessionId: dto.sessionId || `session-${Date.now()}`,
      };
    }

    // 2. Phản hồi than thở cảm xúc / buồn chán / stress
    if (
      lower.includes('buồn') ||
      lower.includes('chán') ||
      lower.includes('mệt') ||
      lower.includes('stress') ||
      lower.includes('áp lực')
    ) {
      return {
        message: `Dù có chuyện gì xảy ra thì bạn cũng hãy hít thở thật sâu và nghỉ ngơi một chút nhé! Áp lực học tập, công việc hay chuyện tìm nhà trọ đôi khi làm tụi mình mệt mỏi, nhưng mọi khó khăn rồi cũng sẽ qua thôi.\n\nNếu bạn cần một không gian sống mới yên tĩnh, an ninh để đổi gió, mình luôn ở đây sẵn sàng lắng nghe và đồng hành cùng bạn! 😊`,
        suggestedListings: [],
        actions: [
          {
            label: 'Khám phá phòng trọ yên tĩnh, an ninh',
            actionType: 'NAVIGATE',
            url: '/phong-tro',
            icon: 'home',
          },
        ],
        quickReplies: [
          'Kinh nghiệm chọn phòng trọ an ninh, yên tĩnh',
          'Tìm phòng trọ giá tốt gần trường',
          'Mẹo sinh tồn cho sinh viên xa nhà',
        ],
        sessionId: dto.sessionId || `session-${Date.now()}`,
      };
    }

    // 3. Phản hồi hỏi danh tính bot / chitchat
    return {
      message: `Xin chào bạn! Mình là **Trợ lý AI Trọ Mate** 🤖 - người bạn đồng hành tin cậy của sinh viên và người thuê trọ tại Việt Nam.\n\nMình có thể hỗ trợ bạn:\n- 🔍 Tìm phòng trọ theo Quận, Trường ĐH, tầm giá hoặc tiện ích (gác lửng, ban công, có video tour).\n- 🧭 Định vị phòng trọ gần bạn nhất qua Bản đồ số GPS.\n- 📋 Tư vấn hợp đồng thuê trọ, tiền cọc, giá điện nước chuẩn nhà nước.\n- 📊 Lập dự toán chi phí sinh hoạt hàng tháng.\n- 📅 Hỗ trợ đặt lịch hẹn xem phòng trực tiếp với chủ trọ.\n\nBạn đang cần mình hỗ trợ điều gì hôm nay?`,
      suggestedListings: [],
      actions: [
        {
          label: 'Mở Bản đồ số tìm phòng quanh tôi',
          actionType: 'NAVIGATE',
          url: '/ban-do?nearMe=true',
          icon: 'map',
        },
      ],
      quickReplies: [
        'Tìm phòng trọ sinh viên giá rẻ',
        'Cách đặt lịch xem phòng trực tiếp',
        'Lưu ý về tiền cọc khi thuê trọ',
      ],
      sessionId: dto.sessionId || `session-${Date.now()}`,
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
          timeoutMs: 8000,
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
          timeoutMs: 8000,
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

  /**
   * Xử lý câu hỏi tham chiếu căn phòng cụ thể từ kết quả đề xuất trước đó (Co-reference Resolution)
   */
  private async handleRoomReference(
    parsed: ParsedUserQuery,
    dto: CopilotChatDto,
    abortSignal?: AbortSignal,
  ): Promise<CopilotChatResponse> {
    const targetIdx = parsed.targetRoomIndex ?? 0;
    let targetListingId: string | null = null;

    // 1. Quét ngược lịch sử trò chuyện để tìm listing ID
    if (dto.history && dto.history.length > 0) {
      for (let i = dto.history.length - 1; i >= 0; i--) {
        const item = dto.history[i];
        if (item.role === 'assistant') {
          // A. Tìm trong meta.listingIds
          if (item.meta?.listingIds && Array.isArray(item.meta.listingIds) && item.meta.listingIds.length > 0) {
            targetListingId = item.meta.listingIds[targetIdx] || item.meta.listingIds[0];
            break;
          }
          // B. Tìm regex trong nội dung văn bản của assistant: ID: [a-f0-9-]{36}
          const idMatches = Array.from(item.content.matchAll(/ID:\s*([a-f0-9\-]{36})/gi)).map((m) => m[1]);
          if (idMatches.length > 0) {
            targetListingId = idMatches[targetIdx] || idMatches[0];
            break;
          }
        }
      }
    }

    let listing: any = null;
    if (targetListingId) {
      listing = await this.prisma.listing.findUnique({
        where: { id: targetListingId },
        select: {
          id: true,
          title: true,
          description: true,
          rentalPrice: true,
          vipTier: true,
          isVerified: true,
          videoUrl: true,
          images: { take: 3, select: { imageUrl: true } },
          room: {
            select: {
              area: true,
              roomType: true,
              amenities: { select: { name: true } },
              property: {
                select: {
                  name: true,
                  address: true,
                  ward: true,
                  district: true,
                  province: true,
                  owner: {
                    select: {
                      id: true,
                      fullName: true,
                      avatarUrl: true,
                      phoneNumber: { select: { number: true } },
                    },
                  },
                },
              },
            },
          },
        },
      });
    }

    if (!listing) {
      return {
        message:
          'Bạn đang hỏi thông tin chi tiết về phòng trọ nào nhỉ? Bạn có thể cho mình biết khu vực muốn tìm (ví dụ: Quận Gò Vấp, Quận 10, gần trường IUH...) để mình đề xuất danh sách phòng trước, sau đó bạn có thể hỏi chi tiết từng căn nhé!',
        suggestedListings: [],
        quickReplies: [
          'Tìm phòng trọ Quận Gò Vấp',
          'Tìm phòng trọ gần trường IUH',
          'Mở Bản đồ số tìm phòng quanh tôi',
        ],
        sessionId: dto.sessionId || `session-${Date.now()}`,
      };
    }

    const amenitiesList = listing.room?.amenities?.map((a: any) => a.name) || [];
    const desc = listing.description || '';
    const ownerName = listing.room?.property?.owner?.fullName || 'Chủ trọ Trọ Mate';
    const ownerPhone = listing.room?.property?.owner?.phoneNumber?.number;
    const address = `${listing.room?.property?.address}, ${listing.room?.property?.ward}, ${listing.room?.property?.district}, ${listing.room?.property?.province}`;
    const priceStr = `${Number(listing.rentalPrice).toLocaleString('vi-VN')} đ/tháng`;
    const areaStr = `${listing.room?.area || 25} m²`;

    const factSheet = `
Thông tin căn phòng đang được hỏi:
- Tiêu đề: ${listing.title}
- Giá thuê: ${priceStr}
- Diện tích: ${areaStr}
- Địa chỉ: ${address}
- Danh sách tiện ích có sẵn: ${amenitiesList.length > 0 ? amenitiesList.join(', ') : 'Cơ bản'}
- Mô tả chi tiết từ chủ nhà: ${desc}
- Chủ nhà: ${ownerName} ${ownerPhone ? `(SĐT: ${ownerPhone})` : ''}
- Video tour: ${listing.videoUrl ? 'Có video quay thực tế' : 'Chưa có video'}
    `.trim();

    const systemInstruction = `Bạn là Trợ lý AI Trọ Mate (chuyên gia tư vấn thông tin chi tiết phòng trọ).
Nhiệm vụ: Trả lời câu hỏi của người dùng về căn phòng trọ cụ thể đang được hỏi một cách trung thực, chính xác 100% dựa trên Thông tin căn phòng được cung cấp.
Quy tắc:
1. Nếu phòng CÓ tiện ích/đặc điểm người dùng hỏi (ví dụ: ban công, máy lạnh, thú cưng, gác lửng): Trả lời rõ ràng là CÓ và nêu chi tiết.
2. Nếu phòng KHÔNG CÓ tiện ích đó: Trả lời thẳng thắn là KHÔNG CÓ, không bịa đặt tiện ích.
3. Nếu người dùng hỏi về chủ nhà, giá cọc, số điện thoại: Cung cấp thông tin theo đúng dữ liệu.
4. Giữ giọng văn thân thiện, chu đáo, hỗ trợ sinh viên và người thuê.`;

    const prompt = `${factSheet}\n\nTin nhắn người dùng: "${parsed.rawText}"\nHãy trả lời chi tiết, chính xác:`;

    const aiAnswer = await this.circuitBreaker.executeWithFallback(
      async (provider) => {
        return await provider.generateText(prompt, {
          systemInstruction,
          temperature: 0.4,
          maxOutputTokens: 350,
          abortSignal,
          timeoutMs: 8000,
        });
      },
      async () => {
        return `Về căn phòng **"${listing.title}"** tại ${listing.room?.property?.address}:\n- Giá thuê: **${priceStr}**\n- Diện tích: **${areaStr}**\n- Tiện ích nổi bật: ${amenitiesList.slice(0, 4).join(', ') || 'Đầy đủ cơ bản'}\n- Chủ nhà: **${ownerName}**${ownerPhone ? ` (SĐT: ${ownerPhone})` : ''}\n\nBạn có thể bấm các nút bên dưới để xem chi tiết, đặt lịch hẹn trực tiếp hoặc gọi cho chủ nhà nhé!`;
      },
      { abortSignal },
    );

    const actions: ChatActionItem[] = [
      {
        label: 'Xem chi tiết phòng',
        actionType: 'NAVIGATE',
        url: `/phong-tro/${listing.id}`,
        icon: 'external-link',
      },
      {
        label: 'Đặt lịch xem phòng',
        actionType: 'BOOK_APPOINTMENT',
        url: `/phong-tro/${listing.id}`,
        icon: 'calendar',
        metadata: {
          listingId: listing.id,
          title: listing.title,
        },
      },
    ];

    if (ownerPhone) {
      actions.push({
        label: `Gọi chủ trọ: ${ownerPhone}`,
        actionType: 'NAVIGATE',
        url: `tel:${ownerPhone}`,
        icon: 'phone',
      });
    }

    return {
      message: aiAnswer,
      suggestedListings: [
        {
          id: listing.id,
          title: listing.title,
          rentalPrice: Number(listing.rentalPrice),
          area: listing.room?.area || 25,
          address: `${listing.room?.property?.address}, ${listing.room?.property?.ward}, ${listing.room?.property?.district}`,
          imageUrl: listing.images?.[0]?.imageUrl || null,
          vipTier: listing.vipTier,
        },
      ],
      actions,
      quickReplies: [
        'Đặt lịch xem phòng này',
        'Kinh nghiệm khi đi xem phòng',
        'Tìm thêm phòng khác quanh khu vực này',
      ],
      sessionId: dto.sessionId || `session-${Date.now()}`,
    };
  }

  /**
   * Dự toán chi phí sinh hoạt hàng tháng khi thuê trọ (Living Cost Advisor)
   */
  private async handleCostEstimation(
    parsed: ParsedUserQuery,
    dto: CopilotChatDto,
    abortSignal?: AbortSignal,
  ): Promise<CopilotChatResponse> {
    let rentPrice = parsed.priceRange.maxPrice || parsed.priceRange.minPrice || 3_000_000;
    const matchTr = parsed.rawText.match(/(\d+(?:\.\d+)?)\s*(?:tr|triệu|trieu|củ)\b/i);
    if (matchTr) {
      rentPrice = Math.round(parseFloat(matchTr[1]) * 1_000_000);
    }

    const rentFormatted = rentPrice.toLocaleString('vi-VN');

    const electricMin = 200_000;
    const electricMax = 550_000;
    const waterMin = 80_000;
    const waterMax = 100_000;
    const serviceMin = 100_000;
    const serviceMax = 150_000;
    const parkingEst = 120_000;

    const totalMin = rentPrice + electricMin + waterMin + serviceMin + parkingEst;
    const totalMax = rentPrice + electricMax + waterMax + serviceMax + parkingEst;
    const depositNeeded = rentPrice;

    const systemInstruction = `Bạn là Trợ lý AI Tài Chính & Thuê Trọ Trọ Mate.
Tư vấn bảng dự toán chi phí sinh hoạt hàng tháng khi thuê phòng trọ một cách chi tiết, thực tế, minh bạch và súc tích. Dùng định dạng gạch đầu dòng rõ ràng.`;

    const prompt = `Tin nhắn người dùng: "${parsed.rawText}"\nMức giá phòng cơ bản: ${rentFormatted} đ/tháng.\nHãy lập bảng dự toán chi phí hàng tháng và lời khuyên về tiền cọc ban đầu cho người dùng.`;

    const aiAnswer = await this.circuitBreaker.executeWithFallback(
      async (provider) => {
        return await provider.generateText(prompt, {
          systemInstruction,
          temperature: 0.4,
          maxOutputTokens: 400,
          abortSignal,
          timeoutMs: 8000,
        });
      },
      async () => {
        return `### 📊 BẢNG DỰ TOÁN CHI PHÍ HÀNG THÁNG KHI THUÊ PHÒNG ${rentFormatted} Đ/THÁNG:

1. **Tiền phòng cố định:** \`${rentFormatted} đ/tháng\`
2. **Tiền điện sinh hoạt (3.500đ - 3.800đ/kWh):**
   - *Dùng cơ bản (quạt, đèn, laptop, tủ lạnh):* ~180.000đ - 250.000đ/tháng (50 - 70 kWh).
   - *Có bật máy lạnh (6-8h/ngày):* ~450.000đ - 650.000đ/tháng (120 - 170 kWh).
3. **Tiền nước sinh hoạt:** ~80.000đ - 100.000đ/người/tháng (hoặc 20.000đ - 25.000đ/m³).
4. **Phí dịch vụ phụ trợ:**
   - *Internet / Wifi tốc độ cao:* ~50.000đ - 100.000đ/phòng.
   - *Phí rác & vệ sinh khu vực chung:* ~30.000đ - 50.000đ/phòng.
   - *Gửi xe máy (nếu có):* ~100.000đ - 150.000đ/xe/tháng.

👉 **TỔNG CHI PHÍ THỰC TẾ MỖI THÁNG:**
- **Không dùng máy lạnh:** Khoảng \`${totalMin.toLocaleString('vi-VN')} đ/tháng\` (thêm ~500k - 600k phí biến đổi).
- **Có dùng máy lạnh:** Khoảng \`${totalMax.toLocaleString('vi-VN')} đ/tháng\` (thêm ~800k - 1tr phí biến đổi).

💡 **LƯU Ý KHOẢN TIỀN CẦN CHUẨN BỊ BAN ĐẦU:**
- Khi dọn vào, bạn cần chuẩn bị: **Tiền phòng tháng đầu + Tiền cọc (thường là 01 tháng)** = Khoảng \`${(depositNeeded * 2).toLocaleString('vi-VN')} đ\`. Tiền cọc sẽ được hoàn lại 100% khi thanh lý hợp đồng đúng hẹn!`;
      },
      { abortSignal },
    );

    const searchUrl = `/phong-tro?maxPrice=${rentPrice}`;
    return {
      message: aiAnswer,
      suggestedListings: [],
      actions: [
        {
          label: `Tìm phòng trọ tầm giá ${(rentPrice / 1_000_000).toLocaleString('vi-VN')} triệu`,
          actionType: 'NAVIGATE',
          url: searchUrl,
          icon: 'search',
        },
        {
          label: 'Xem phòng trên Bản đồ số',
          actionType: 'NAVIGATE',
          url: `/ban-do?maxPrice=${rentPrice}`,
          icon: 'map',
        },
      ],
      quickReplies: [
        `Tìm phòng trọ dưới ${(rentPrice / 1_000_000).toLocaleString('vi-VN')} triệu`,
        'Mẹo dùng máy lạnh tiết kiệm điện khi ở trọ',
        'Lưu ý về tiền cọc phòng trọ tránh mất tiền',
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

    // Chỉ dùng tọa độ GPS trình duyệt khi người dùng THỰC SỰ có ý định tìm phòng
    const isNearMeExplicit =
      lower.includes('gần tôi') ||
      lower.includes('quanh tôi') ||
      lower.includes('ở gần đây') ||
      lower.includes('gần đây') ||
      lower.includes('vị trí của tôi') ||
      parsed.actionType === 'NEAR_ME_MAP';

    const effectiveLat = (isFindingRoomExplicit || isNearMeExplicit) ? dto.latitude : undefined;
    const effectiveLng = (isFindingRoomExplicit || isNearMeExplicit) ? dto.longitude : undefined;

    const matchingListings = (isFindingRoomExplicit || isNearMeExplicit || parsed.district || parsed.university || parsed.province)
      ? await this.queryRelevantListings(
          parsed.university,
          parsed.district,
          parsed.province,
          parsed.priceRange,
          parsed.features,
          parsed.rawText,
          effectiveLat,
          effectiveLng,
        )
      : [];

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

        const criteria = parts.length > 0 ? parts.join(', ') : 'khu vực phù hợp với bạn';
        fallbackMessage = `Xin chào bạn! Trợ lý AI Trọ Mate đã tìm thấy các phòng trọ thực tế tại ${criteria} trên hệ thống. Dưới đây là các gợi ý tốt nhất dành cho bạn:`;
      }
    } else {
      if (parsed.features.includes('video')) {
        fallbackMessage = `Dạ hiện tại trên hệ thống Trọ Mate chưa có phòng trọ nào có video tour thực tế${
          parsed.district ? ` tại ${parsed.district.name}` : parsed.university ? ` gần ${parsed.university.name}` : ''
        }. Trọ Mate đang tích cực khuyến khích các chủ trọ cập nhật video phòng trực tiếp. Bạn có thể tham khảo thêm các phòng có hình ảnh thực tế chất lượng cao nhé!`;
      } else if (parsed.university) {
        fallbackMessage = `Dạ hiện tại các phòng quanh ${parsed.university.name} (${parsed.university.district}) đang tạm hết phòng trống${
          parsed.priceRange.maxPrice ? ` tầm giá dưới ${(parsed.priceRange.maxPrice / 1_000_000).toLocaleString('vi-VN')} triệu` : ''
        }. Bạn có thể tham khảo thêm các phòng tại khu vực lân cận nhé!`;
      } else if (parsed.district) {
        fallbackMessage = `Dạ hiện tại hệ thống chưa có phòng hoàn toàn khớp${
          parsed.priceRange.maxPrice ? ` với mức giá dưới ${(parsed.priceRange.maxPrice / 1_000_000).toLocaleString('vi-VN')} triệu` : ''
        } tại ${parsed.district.name}. Bạn có thể tham khảo các phòng lân cận hoặc điều chỉnh nhẹ tầm giá nhé!`;
      } else if (parsed.province) {
        fallbackMessage = `Dạ hiện tại trên hệ thống Trọ Mate chưa có tin đăng phòng trọ tại khu vực ${parsed.province.name}. Trọ Mate đang liên tục mở rộng mạng lưới liên kết chủ trọ trên toàn quốc, bạn có thể tham khảo thêm các khu vực khác nhé!`;
      } else {
        fallbackMessage = `Xin chào bạn! Mình là Trợ lý AI Trọ Mate. Bạn có thể chia sẻ thêm về quận/huyện, khoảng giá mong muốn hoặc tiện ích cần có (gác lửng, máy lạnh, ban công, có video) để mình hỗ trợ chuẩn xác nhất nhé!`;
      }
    }

    // Format danh sách phòng làm ngữ cảnh cho LLM
    const listingsContext = matchingListings
      .slice(0, 4)
      .map(
        (l, i) =>
          `[Phòng ${i + 1}] ID: ${l.id} | Tiêu đề: ${l.title} | Giá: ${Number(l.rentalPrice).toLocaleString('vi-VN')} đ/tháng | DT: ${l.room?.area || 25}m² | Cự ly: ${l.distanceKm !== undefined ? `Cách ${l.distanceTarget ? `${l.distanceTarget} ` : ''}~${l.distanceKm} km` : 'Trong khu vực'} | Địa chỉ: ${l.room?.property?.address}, ${l.room?.property?.ward}, ${l.room?.property?.district}, ${l.room?.property?.province} | Tiện ích: ${l.room?.amenities?.map((a: any) => a.name).join(', ') || 'Cơ bản'} | VIP: ${l.vipTier}${l.videoUrl ? ' | Có video tour' : ''}`,
      )
      .join('\n');

    const systemInstruction = `Bạn là Trợ lý AI Trọ Mate (Trí Tuệ Nhân Tạo tư vấn phòng trọ và đời sống sinh viên số 1 Việt Nam).
Tính cách: Nhiệt tình, chu đáo, am hiểu sâu sắc về bất động sản cho thuê, giá cả thực tế và pháp lý phòng trọ tại Việt Nam.

Quy tắc ứng xử cốt lõi:
1. Nếu người dùng hỏi tìm phòng: Luôn ưu tiên giới thiệu các phòng thực tế từ danh sách phòng được cung cấp dưới đây. Nêu rõ ưu điểm (vị trí, giá cả, tiện ích). Tuyệt đối KHÔNG đề xuất phòng ở tỉnh/thành phố hoặc quận khác nếu người dùng đã chỉ định tỉnh, quận hoặc trường cụ thể!
2. Nếu không có phòng khớp yêu cầu: Thẳng thắn thông báo chưa có phòng phù hợp và đưa ra lời khuyên thực tế hữu ích, không hứa hẹn sai sự thật.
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
          timeoutMs: 8000,
        });
      },
      async () => fallbackMessage,
      { abortSignal },
    );

    // BẢO ĐẢM NHẤT QUÁN TUYỆT ĐỐI GIỮA VĂN BẢN VÀ DANH SÁCH CARDS ĐỀ XUẤT:
    let filteredListings = [...matchingListings];
    if (parsed.district) {
      filteredListings = filteredListings.filter(
        (l) =>
          l.room?.property?.district?.toLowerCase().includes(parsed.district!.name.toLowerCase()) ||
          l.room?.property?.address?.toLowerCase().includes(parsed.district!.name.toLowerCase()),
      );
    } else if (parsed.university) {
      filteredListings = filteredListings.filter((l) => {
        const d = l.distanceKm;
        const districtMatch = l.room?.property?.district
          ?.toLowerCase()
          .includes(parsed.university!.district.toLowerCase());
        return (d !== undefined && d <= 6.0) || districtMatch;
      });
    } else if (parsed.province) {
      filteredListings = filteredListings.filter(
        (l) =>
          l.room?.property?.province?.toLowerCase().includes(parsed.province!.name.toLowerCase()) ||
          l.room?.property?.address?.toLowerCase().includes(parsed.province!.name.toLowerCase()),
      );
    }

    if (parsed.features.includes('video')) {
      filteredListings = filteredListings.filter((l) => Boolean(l.videoUrl));
    }

    const totalMatches = filteredListings.length;
    const formattedListings = filteredListings.slice(0, 3).map((l) => {
      let distStr = '';
      if (l.distanceKm !== undefined && l.distanceKm < 100) {
        if (l.distanceTarget) {
          distStr = ` • Cách ${l.distanceTarget} ~${l.distanceKm} km`;
        } else {
          distStr = ` • Cách ~${l.distanceKm} km`;
        }
      }
      return {
        id: l.id,
        title: l.title,
        rentalPrice: Number(l.rentalPrice),
        area: l.room?.area || 25,
        address: `${l.room?.property?.address}, ${l.room?.property?.ward}, ${l.room?.property?.district}${distStr}`,
        imageUrl: l.images?.[0]?.imageUrl || null,
        vipTier: l.vipTier,
        videoUrl: l.videoUrl || null,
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
      label: totalMatches > 0 ? 'Xem trên Bản đồ số' : 'Khám phá phòng lân cận trên Bản đồ',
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

    // 0. Video tour / Có video
    if (lower.includes('video') || lower.includes('clip')) {
      return {
        videoUrl: { not: null },
      };
    }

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

    // 5. Khép kín / WC riêng
    if (
      lower.includes('khép kín') ||
      lower.includes('wc riêng') ||
      lower.includes('vệ sinh riêng') ||
      lower.includes('toilet')
    ) {
      return {
        OR: [
          { title: { contains: 'khép kín', mode: 'insensitive' } },
          { title: { contains: 'wc riêng', mode: 'insensitive' } },
          { title: { contains: 'vệ sinh riêng', mode: 'insensitive' } },
          { description: { contains: 'khép kín', mode: 'insensitive' } },
          { description: { contains: 'wc riêng', mode: 'insensitive' } },
          { description: { contains: 'vệ sinh riêng', mode: 'insensitive' } },
          { description: { contains: 'toilet riêng', mode: 'insensitive' } },
          {
            room: {
              amenities: {
                some: {
                  OR: [
                    { name: { contains: 'khép kín', mode: 'insensitive' } },
                    { name: { contains: 'WC', mode: 'insensitive' } },
                  ],
                },
              },
            },
          },
        ],
      };
    }

    // 6. Thú cưng / Cho nuôi pet
    if (lower.includes('thú cưng') || lower.includes('pet') || lower.includes('mèo') || lower.includes('chó')) {
      return {
        OR: [
          { title: { contains: 'thú cưng', mode: 'insensitive' } },
          { title: { contains: 'pet', mode: 'insensitive' } },
          { description: { contains: 'thú cưng', mode: 'insensitive' } },
          { description: { contains: 'nuôi mèo', mode: 'insensitive' } },
          { description: { contains: 'nuôi chó', mode: 'insensitive' } },
          { description: { contains: 'cho nuôi', mode: 'insensitive' } },
          { description: { contains: 'pet', mode: 'insensitive' } },
          {
            room: {
              amenities: {
                some: {
                  name: { contains: 'thú cưng', mode: 'insensitive' },
                },
              },
            },
          },
        ],
      };
    }

    // 7. Giờ giấc tự do / Không chung chủ
    if (lower.includes('giờ giấc') || lower.includes('tự do') || lower.includes('không chung chủ')) {
      return {
        OR: [
          { title: { contains: 'giờ giấc tự do', mode: 'insensitive' } },
          { title: { contains: 'giờ tự do', mode: 'insensitive' } },
          { title: { contains: 'không chung chủ', mode: 'insensitive' } },
          { description: { contains: 'giờ giấc tự do', mode: 'insensitive' } },
          { description: { contains: 'giờ tự do', mode: 'insensitive' } },
          { description: { contains: 'không chung chủ', mode: 'insensitive' } },
        ],
      };
    }

    // 8. Khóa vân tay
    if (lower.includes('vân tay') || lower.includes('khóa điện tử')) {
      return {
        OR: [
          { title: { contains: 'vân tay', mode: 'insensitive' } },
          { description: { contains: 'vân tay', mode: 'insensitive' } },
          {
            room: {
              amenities: {
                some: {
                  name: { contains: 'vân tay', mode: 'insensitive' },
                },
              },
            },
          },
        ],
      };
    }

    // 9. Thang máy
    if (lower.includes('thang máy')) {
      return {
        OR: [
          { title: { contains: 'thang máy', mode: 'insensitive' } },
          { description: { contains: 'thang máy', mode: 'insensitive' } },
          {
            room: {
              amenities: {
                some: {
                  name: { contains: 'thang máy', mode: 'insensitive' },
                },
              },
            },
          },
        ],
      };
    }

    // 10. Bếp riêng / Nấu ăn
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

    // 11. Tủ lạnh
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

    // 12. Máy giặt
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

    // 13. Nước nóng / Nóng lạnh
    if (lower.includes('nóng lạnh') || lower.includes('nước nóng')) {
      return {
        OR: [
          { title: { contains: 'nóng lạnh', mode: 'insensitive' } },
          { description: { contains: 'nóng lạnh', mode: 'insensitive' } },
          { description: { contains: 'nước nóng', mode: 'insensitive' } },
          {
            room: {
              amenities: {
                some: {
                  name: { contains: 'nóng lạnh', mode: 'insensitive' },
                },
              },
            },
          },
        ],
      };
    }

    // 14. An ninh / Bảo vệ
    if (lower.includes('an ninh') || lower.includes('bảo vệ') || lower.includes('camera')) {
      return {
        OR: [
          { title: { contains: 'an ninh', mode: 'insensitive' } },
          { title: { contains: 'bảo vệ', mode: 'insensitive' } },
          { title: { contains: 'camera', mode: 'insensitive' } },
          { description: { contains: 'an ninh', mode: 'insensitive' } },
          { description: { contains: 'bảo vệ', mode: 'insensitive' } },
          { description: { contains: 'camera', mode: 'insensitive' } },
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
      videoUrl: true,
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
      // PRIORITY 1: TÌM THEO TRƯỜNG ĐẠI HỌC (GEOSPATIAL XUNG QUANH TỌA ĐỘ TRƯỜNG ĐH)
      if (university && university.latitude && university.longitude) {
        const searchRadii = [university.radiusKm || 2.5, 5.0];
        for (const radius of searchRadii) {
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

          const rawUniItems = await this.prisma.listing.findMany({
            where: whereGeo,
            take: 15,
            select: selectProjection,
          });

          const itemsWithUniDistance = rawUniItems
            .map((item) => {
              const propLat = item.room?.property?.latitude;
              const propLng = item.room?.property?.longitude;
              const distanceKm =
                propLat && propLng
                  ? this.calculateHaversineDistance(university.latitude, university.longitude, propLat, propLng)
                  : 999;
              return {
                ...item,
                distanceKm,
                distanceTarget: university.shortName || university.name,
              };
            })
            .filter((item) => item.distanceKm <= radius);

          if (itemsWithUniDistance.length > 0) {
            if (priceRange.isCheapestFirst) {
              itemsWithUniDistance.sort(
                (a, b) => Number(a.rentalPrice) - Number(b.rentalPrice) || a.distanceKm - b.distanceKm,
              );
            } else {
              itemsWithUniDistance.sort(
                (a, b) => a.distanceKm - b.distanceKm || Number(a.rentalPrice) - Number(b.rentalPrice),
              );
            }

            this.logger.log(
              `📍 Found ${itemsWithUniDistance.length} listings around ${university.name} (radius=${radius}km)`,
            );
            return itemsWithUniDistance.slice(0, 6);
          }
        }

        // Nếu quanh tọa độ trường chưa có phòng, tìm theo Quận của trường đó
        const uniDistrictMatches = await this.prisma.listing.findMany({
          where: {
            status: ListingStatus.PUBLISHED,
            room: {
              property: {
                status: PropertyStatus.ACTIVE,
                district: { contains: university.district, mode: 'insensitive' },
              },
            },
            ...(priceRange.maxPrice || priceRange.minPrice
              ? {
                  rentalPrice: {
                    ...(priceRange.maxPrice ? { lte: priceRange.maxPrice } : {}),
                    ...(priceRange.minPrice ? { gte: priceRange.minPrice } : {}),
                  },
                }
              : {}),
            ...(features.length > 0
              ? { AND: features.map((feat) => this.buildFeatureCondition(feat)) }
              : {}),
          },
          take: 6,
          select: selectProjection,
        });

        if (uniDistrictMatches.length > 0) {
          return uniDistrictMatches.map((item) => {
            const propLat = item.room?.property?.latitude;
            const propLng = item.room?.property?.longitude;
            const distanceKm =
              propLat && propLng
                ? this.calculateHaversineDistance(university.latitude, university.longitude, propLat, propLng)
                : undefined;
            return {
              ...item,
              distanceKm,
              distanceTarget: university.shortName || university.name,
            };
          });
        }

        // Đã tìm theo trường cụ thể mà không có phòng -> Trả về rỗng
        return [];
      }

      // PRIORITY 2: TÌM THEO QUẬN/HUYỆN CỤ THỂ (DISTRICT SEARCH)
      if (district) {
        const whereDistrict: any = {
          status: ListingStatus.PUBLISHED,
          room: {
            property: {
              status: PropertyStatus.ACTIVE,
              district: { contains: district.name, mode: 'insensitive' },
            },
          },
        };

        if (province) {
          whereDistrict.room.property.province = { contains: province.name, mode: 'insensitive' };
        }

        if (priceRange.maxPrice || priceRange.minPrice) {
          whereDistrict.rentalPrice = {};
          if (priceRange.maxPrice) whereDistrict.rentalPrice.lte = priceRange.maxPrice;
          if (priceRange.minPrice) whereDistrict.rentalPrice.gte = priceRange.minPrice;
        }

        if (features.length > 0) {
          whereDistrict.AND = features.map((feat) => this.buildFeatureCondition(feat));
        }

        // Pass 2.1: Khớp chuẩn Quận + Giá + Tiện ích
        let districtItems = await this.prisma.listing.findMany({
          where: whereDistrict,
          take: 10,
          orderBy: [{ priorityLevel: 'desc' }, { isVerified: 'desc' }, { publishedAt: 'desc' }],
          select: selectProjection,
        });

        // Pass 2.2: Nếu không có kết quả do tiện ích quá ngặt, nới lỏng tiện ích (trừ khi yêu cầu video)
        if (districtItems.length === 0 && features.length > 0 && !features.includes('video')) {
          delete whereDistrict.AND;
          districtItems = await this.prisma.listing.findMany({
            where: whereDistrict,
            take: 6,
            orderBy: [{ priorityLevel: 'desc' }, { publishedAt: 'desc' }],
            select: selectProjection,
          });
        }

        // Pass 2.3: Nếu vẫn không có do khoảng giá, lấy các phòng giá rẻ nhất tại chính Quận đó
        if (districtItems.length === 0 && (priceRange.maxPrice || priceRange.minPrice)) {
          districtItems = await this.prisma.listing.findMany({
            where: {
              status: ListingStatus.PUBLISHED,
              room: {
                property: {
                  status: PropertyStatus.ACTIVE,
                  district: { contains: district.name, mode: 'insensitive' },
                },
              },
              ...(features.includes('video') ? { videoUrl: { not: null } } : {}),
            },
            take: 6,
            orderBy: [{ rentalPrice: 'asc' }, { priorityLevel: 'desc' }],
            select: selectProjection,
          });
        }

        if (districtItems.length > 0) {
          return districtItems.map((item) => {
            const propLat = item.room?.property?.latitude;
            const propLng = item.room?.property?.longitude;
            const distanceKm =
              userLat && userLng && propLat && propLng
                ? this.calculateHaversineDistance(userLat, userLng, propLat, propLng)
                : undefined;
            return {
              ...item,
              distanceKm,
              distanceTarget: 'vị trí của bạn',
            };
          });
        }

        // Không có phòng trong Quận -> Trả về rỗng (Không trả về phòng quận khác)
        return [];
      }

      // PRIORITY 3: TÌM THEO TỈNH/THÀNH PHỐ CỤ THỂ (PROVINCE SEARCH)
      if (province) {
        const whereProvince: any = {
          status: ListingStatus.PUBLISHED,
          room: {
            property: {
              status: PropertyStatus.ACTIVE,
              province: { contains: province.name, mode: 'insensitive' },
            },
          },
        };

        if (priceRange.maxPrice || priceRange.minPrice) {
          whereProvince.rentalPrice = {};
          if (priceRange.maxPrice) whereProvince.rentalPrice.lte = priceRange.maxPrice;
          if (priceRange.minPrice) whereProvince.rentalPrice.gte = priceRange.minPrice;
        }

        if (features.length > 0) {
          whereProvince.AND = features.map((feat) => this.buildFeatureCondition(feat));
        }

        const provinceItems = await this.prisma.listing.findMany({
          where: whereProvince,
          take: 8,
          orderBy: [{ priorityLevel: 'desc' }, { publishedAt: 'desc' }],
          select: selectProjection,
        });

        if (provinceItems.length > 0) {
          return provinceItems;
        }

        return [];
      }

      // PRIORITY 4: TÌM THEO GPS CỦA USER (Chỉ khi người dùng KHÔNG chỉ định trường, quận, tỉnh)
      if (userLat && userLng) {
        const progressiveRadii = [3.0, 10.0, 30.0];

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

          const itemsWithDistance = rawGeoItems
            .map((item) => {
              const propLat = item.room?.property?.latitude;
              const propLng = item.room?.property?.longitude;
              const distanceKm =
                propLat && propLng ? this.calculateHaversineDistance(userLat, userLng, propLat, propLng) : 999;
              return { ...item, distanceKm, distanceTarget: 'vị trí của bạn' };
            })
            .filter((item) => item.distanceKm <= radius);

          if (itemsWithDistance.length > 0) {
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

      // PRIORITY 5: TÌM KIẾM THEO TIÊU CHÍ TIỆN ÍCH / LANDMARK TOÀN HỆ THỐNG
      const whereGeneral: any = {
        status: ListingStatus.PUBLISHED,
        room: {
          property: {
            status: PropertyStatus.ACTIVE,
          },
        },
      };

      if (priceRange.maxPrice || priceRange.minPrice) {
        whereGeneral.rentalPrice = {};
        if (priceRange.maxPrice) whereGeneral.rentalPrice.lte = priceRange.maxPrice;
        if (priceRange.minPrice) whereGeneral.rentalPrice.gte = priceRange.minPrice;
      }

      if (features.length > 0) {
        whereGeneral.AND = features.map((feat) => this.buildFeatureCondition(feat));
      }

      const cleanQuery = rawQuery
        .replace(/(?:tìm|tim|thuê|thue|cần|can|phòng|phong|trọ|tro|nhà|nha|ở|o|tại|tai|gần|gan|khu|vực|vuc|quanh|xung|quanh|giá|gia|dưới|duoi|tầm|tam|triệu|trieu|tr|tháng|thang)\b/gi, '')
        .trim();

      if (cleanQuery.length >= 3 && !features.length && !priceRange.maxPrice) {
        whereGeneral.room.property.OR = [
          { name: { contains: cleanQuery, mode: 'insensitive' } },
          { address: { contains: cleanQuery, mode: 'insensitive' } },
          { ward: { contains: cleanQuery, mode: 'insensitive' } },
          { district: { contains: cleanQuery, mode: 'insensitive' } },
          { province: { contains: cleanQuery, mode: 'insensitive' } },
        ];
      }

      const generalMatches = await this.prisma.listing.findMany({
        where: whereGeneral,
        take: 6,
        orderBy: [{ priorityLevel: 'desc' }, { publishedAt: 'desc' }],
        select: selectProjection,
      });

      return generalMatches;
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
