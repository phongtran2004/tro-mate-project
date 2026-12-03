import { hasPhrase, toWords } from './text';

/**
 * Kho kiến thức của trợ lý: nguồn duy nhất cho mọi câu trả lời về cách dùng Trọ Mate và kinh nghiệm
 * thuê trọ. Nội dung được rà theo đúng tính năng hệ thống đang có; trợ lý không được tự nghĩ ra tính
 * năng, mức giá hay quy trình nằm ngoài kho này.
 */
export interface KnowledgeEntry {
  id: string;
  title: string;
  /** Cụm từ kích hoạt, đã chuẩn hóa (không dấu). Cụm dài hơn được tính điểm cao hơn. */
  triggers: string[];
  content: string;
  quickReplies: string[];
  actions?: Array<{ label: string; url: string }>;
}

export const KNOWLEDGE_BASE: KnowledgeEntry[] = [
  {
    id: 'deposit',
    title: 'Nạp tiền vào ví',
    triggers: ['nap tien', 'nap vi', 'nap them tien', 'vietqr', 'payos', 'chuyen khoan nap'],
    content: `### Nạp tiền vào ví Trọ Mate
1. Vào **Ví tiền** trong trang quản lý và bấm **Nạp tiền**.
2. Nhập số tiền muốn nạp (tối thiểu 10.000 đ).
3. Quét mã VietQR bằng ứng dụng ngân hàng bất kỳ.

Tiền được cộng vào ví tự động sau khi ngân hàng xác nhận, không cần chờ duyệt thủ công. Số dư ví dùng để mua gói tin VIP, đẩy tin và gói hội viên.`,
    quickReplies: ['Bảng giá tin VIP', 'Cách rút tiền từ ví', 'Số dư ví của tôi'],
    actions: [{ label: 'Mở ví tiền', url: '/quan-ly/vi-tien' }],
  },
  {
    id: 'withdraw',
    title: 'Rút tiền từ ví',
    triggers: ['rut tien', 'rut vi', 'rut ve ngan hang', 'rut so du'],
    content: `### Rút tiền từ ví về ngân hàng
1. Khai báo tài khoản ngân hàng nhận tiền trong **Cài đặt tài khoản**.
2. Vào **Ví tiền**, bấm **Rút tiền** và nhập số tiền (tối thiểu 10.000 đ, không vượt quá số dư).

Lệnh rút được chuyển tự động về tài khoản đã khai báo. Nếu ngân hàng chưa phản hồi kết quả, lệnh ở trạng thái **đang xử lý** và số tiền được giữ lại cho tới khi có kết quả; nếu ngân hàng từ chối, tiền được hoàn về ví.`,
    quickReplies: ['Cách nạp tiền vào ví', 'Số dư ví của tôi'],
    actions: [{ label: 'Mở ví tiền', url: '/quan-ly/vi-tien' }],
  },
  {
    id: 'vip',
    title: 'Gói tin VIP',
    triggers: ['goi vip', 'tin vip', 'vip kim cuong', 'vip vang', 'vip bac', 'bang gia', 'nang cap tin', 'len top', 'uu tien hien thi', 'gia dang tin', 'phi dang tin'],
    content: `### Gói tin VIP
Trọ Mate có ba hạng tin trả phí, xếp trên tin thường trong kết quả tìm kiếm và trên bản đồ:
- **VIP Kim Cương:** ưu tiên hiển thị cao nhất.
- **VIP Vàng:** xếp sau Kim Cương, trên tin thường.
- **VIP Bạc:** mức ưu tiên tiết kiệm nhất.

Đăng **tin thường** thì miễn phí. Giá từng hạng theo số ngày được niêm yết ở trang **Bảng giá**. Phí VIP chỉ bị trừ khi tin được duyệt hiển thị.`,
    quickReplies: ['Đẩy tin là gì', 'Cách nạp tiền vào ví', 'Gói hội viên có gì'],
    actions: [{ label: 'Xem bảng giá', url: '/bang-gia' }],
  },
  {
    id: 'boost',
    title: 'Đẩy tin',
    triggers: ['day tin', 'boost tin', 'lam moi tin', 'dua tin len dau'],
    content: `### Đẩy tin
Đẩy tin đưa tin đăng lên vị trí nổi bật trong **60 phút**. Vào **Quản lý tin đăng**, chọn tin và bấm **Đẩy tin**.

Mỗi lượt đẩy được thanh toán bằng số dư ví, hoặc dùng lượt đẩy miễn phí và voucher đi kèm gói hội viên nếu bạn đang có.`,
    quickReplies: ['Bảng giá tin VIP', 'Gói hội viên có gì'],
    actions: [{ label: 'Quản lý tin đăng', url: '/quan-ly/tin-dang' }],
  },
  {
    id: 'membership',
    title: 'Gói hội viên',
    triggers: ['hoi vien', 'goi hoi vien', 'goi chu tro', 'membership', 'goi dich vu'],
    content: `### Gói hội viên cho chủ trọ
Gói hội viên có thời hạn 30 ngày, dành cho chủ trọ đăng nhiều tin, gồm ba mức: **Cơ Bản**, **VIP Pro** và **VIP Kim Cương**. Quyền lợi (lượt đẩy tin, voucher tin VIP) và giá từng gói được liệt kê ở trang **Gói hội viên & Dịch vụ**. Gói được thanh toán bằng số dư ví.`,
    quickReplies: ['Bảng giá tin VIP', 'Cách nạp tiền vào ví'],
    actions: [{ label: 'Xem gói hội viên', url: '/quan-ly/goi-dich-vu' }],
  },
  {
    id: 'post',
    title: 'Đăng tin cho thuê',
    triggers: ['dang tin', 'dang phong', 'cho thue phong', 'dang bai', 'tao tin', 'cach dang'],
    content: `### Đăng tin cho thuê
1. Bấm **Đăng tin**, chọn dãy trọ và phòng (hoặc tạo mới), ghim vị trí trên bản đồ.
2. Nhập giá thuê, tiền cọc, diện tích và chọn tiện ích. Có thể bấm **Tạo với AI** để hệ thống viết tiêu đề và mô tả từ thông tin bạn đã nhập.
3. Tải ảnh thật của phòng (và video nếu có), rồi chọn tin thường hoặc gói VIP.

Tài khoản cần xác thực số điện thoại trước khi đăng. Sau khi gửi, tin được kiểm duyệt tự động.`,
    quickReplies: ['Tin đăng được duyệt thế nào', 'Bảng giá tin VIP', 'AI viết mô tả thế nào'],
    actions: [{ label: 'Đăng tin mới', url: '/dang-tin' }],
  },
  {
    id: 'ai-writer',
    title: 'AI viết tiêu đề và mô tả',
    triggers: ['ai viet', 'viet bai', 'viet mo ta', 'tao mo ta', 'tao tieu de', 'viet tieu de', 'tao bang ai'],
    content: `### AI viết tiêu đề và mô tả
Ở bước nhập nội dung khi đăng tin, bấm **Tạo với AI**. Hệ thống dùng địa chỉ, diện tích, giá, loại phòng và tiện ích bạn đã nhập để viết tiêu đề và mô tả theo một trong ba phong cách: trẻ trung, chuyên nghiệp hoặc tối giản.

Bạn nên đọc lại và chỉnh cho đúng thực tế trước khi đăng, vì nội dung vẫn được kiểm duyệt như mọi tin khác.`,
    quickReplies: ['Cách đăng tin cho thuê', 'Tin đăng được duyệt thế nào'],
    actions: [{ label: 'Đăng tin mới', url: '/dang-tin' }],
  },
  {
    id: 'moderation',
    title: 'Kiểm duyệt tin đăng',
    triggers: ['duyet tin', 'kiem duyet', 'cho duyet', 'bi tu choi', 'tin bi an', 'duoc duyet', 'duyet', 'tu choi tin', 'tin bi tu choi'],
    content: `### Kiểm duyệt tin đăng
Mỗi tin được AI kiểm tra nội dung, hình ảnh và video ngay khi gửi, với ba kết quả:
- **Hiển thị ngay** nếu tin hợp lệ.
- **Bị từ chối** kèm lý do nếu vi phạm (giá bất thường, nội dung cấm, ảnh không phải phòng trọ...). Bạn sửa rồi gửi lại được.
- **Chờ quản trị viên duyệt** nếu AI không kiểm tra được đầy đủ. Tin chưa hiển thị và chưa bị trừ phí VIP cho tới khi được duyệt.

Khi sửa nội dung một tin đang hiển thị, tin được kiểm duyệt lại.`,
    quickReplies: ['Cách đăng tin cho thuê', 'Tin xác thực là gì'],
    actions: [{ label: 'Quản lý tin đăng', url: '/quan-ly/tin-dang' }],
  },
  {
    id: 'verified',
    title: 'Tin xác thực',
    triggers: ['tich xanh', 'xac thuc tin', 'tin xac thuc', 'xac minh tin', 'chinh chu', 'huy hieu xac thuc', 'da xac thuc'],
    content: `### Tin xác thực
Tin có nhãn **Đã xác thực** là tin mà chủ trọ đã gửi yêu cầu xác thực và được quản trị viên chấp thuận. Trong **Quản lý tin đăng**, chủ trọ chọn tin, bấm **Xác thực tin** và gửi thông tin chứng minh. Tin xác thực được ưu tiên hơn trong kết quả tìm kiếm.

Nhãn này tăng độ tin cậy, nhưng bạn vẫn nên xem phòng trực tiếp trước khi đặt cọc.`,
    quickReplies: ['Kinh nghiệm đặt cọc an toàn', 'Báo cáo tin sai sự thật'],
  },
  {
    id: 'booking',
    title: 'Đặt lịch xem phòng',
    triggers: ['dat lich', 'hen xem phong', 'lich xem phong', 'lich hen', 'cach hen', 'huy lich', 'doi lich'],
    content: `### Đặt lịch xem phòng
Ở trang chi tiết một tin, bấm **Đặt lịch xem phòng**, chọn ngày giờ và gửi yêu cầu. Bạn cần đăng nhập và đã xác thực số điện thoại.

Chủ trọ nhận thông báo và xác nhận hoặc từ chối trong **Quản lý khách hàng**. Bạn theo dõi và hủy lịch trong mục **Lịch hẹn**. Trong cuộc trò chuyện này, bạn cũng có thể nhắn "đặt lịch xem phòng 1" sau khi mình gợi ý phòng.`,
    quickReplies: ['Lịch hẹn của tôi', 'Kinh nghiệm đi xem phòng'],
    actions: [{ label: 'Lịch hẹn của tôi', url: '/quan-ly/lich-hen' }],
  },
  {
    id: 'contact',
    title: 'Liên hệ chủ trọ',
    triggers: ['lien he chu tro', 'goi chu tro', 'so dien thoai chu', 'chat zalo', 'nhan tin chu tro', 'lien lac chu'],
    content: `### Liên hệ chủ trọ
Ở trang chi tiết tin đăng, bạn có thể **xem số điện thoại**, **chat Zalo** hoặc **đặt lịch xem phòng**. Cả ba đều cần đăng nhập và xác thực số điện thoại, để chủ trọ biết ai đang liên hệ và hạn chế tin rác.`,
    quickReplies: ['Cách đặt lịch xem phòng', 'Kinh nghiệm đi xem phòng'],
  },
  {
    id: 'favorite',
    title: 'Lưu tin',
    triggers: ['luu tin', 'yeu thich', 'tin da luu', 'luu phong', 'xem lai tin'],
    content: `### Lưu tin để xem lại
Bấm biểu tượng trái tim trên thẻ tin hoặc ở trang chi tiết để lưu. Các tin đã lưu nằm trong mục **Tin đã lưu**. Những tin bạn lưu và xem cũng giúp trang chủ gợi ý phòng sát nhu cầu của bạn hơn.`,
    quickReplies: ['Tìm phòng gần tôi', 'Cách đặt lịch xem phòng'],
    actions: [{ label: 'Tin đã lưu', url: '/tin-da-luu' }],
  },
  {
    id: 'report',
    title: 'Báo cáo tin vi phạm',
    triggers: ['bao cao tin', 'bao cao vi pham', 'tin gia', 'tin ao', 'tin lua dao', 'sai su that', 'to cao'],
    content: `### Báo cáo tin vi phạm
Nếu thấy tin sai sự thật, phòng ảo hoặc có dấu hiệu lừa đảo, bấm **Báo cáo** ở trang chi tiết tin, chọn lý do và mô tả ngắn. Quản trị viên xem xét báo cáo và có thể ẩn tin hoặc xử lý tài khoản đăng.`,
    quickReplies: ['Kinh nghiệm đặt cọc an toàn', 'Tin xác thực là gì'],
  },
  {
    id: 'map',
    title: 'Bản đồ',
    triggers: ['ban do', 'tim tren ban do', 'xem ban do', 'dinh vi', 'vi tri cua toi', 'bat vi tri'],
    content: `### Tìm phòng trên bản đồ
Trang **Bản đồ** hiển thị các tin đang cho thuê theo vị trí thật. Bật định vị để thấy khoảng cách từ bạn tới từng phòng, bấm vào một điểm để xem nhanh giá và thông tin, và so sánh trực tiếp các phòng trên bản đồ.`,
    quickReplies: ['Tìm phòng gần tôi', 'Tìm phòng gần IUH'],
    actions: [{ label: 'Mở bản đồ', url: '/ban-do' }],
  },
  {
    id: 'password',
    title: 'Mật khẩu',
    triggers: ['quen mat khau', 'doi mat khau', 'dat lai mat khau', 'mat khau'],
    content: `### Mật khẩu
- **Quên mật khẩu:** ở hộp đăng nhập, bấm **Quên mật khẩu?**, nhập số điện thoại đã đăng ký, nhập mã OTP gửi qua SMS rồi đặt mật khẩu mới.
- **Đổi mật khẩu:** vào **Cài đặt tài khoản**, nhập mật khẩu hiện tại và mật khẩu mới.`,
    quickReplies: ['Cách đăng ký tài khoản', 'Xác thực số điện thoại'],
  },
  {
    id: 'account',
    title: 'Tài khoản',
    triggers: ['dang ky tai khoan', 'tao tai khoan', 'xac thuc so dien thoai', 'dang nhap google', 'vai tro', 'tro thanh chu tro', 'lam chu tro'],
    content: `### Tài khoản
Bạn đăng ký bằng số điện thoại (xác thực qua mã OTP) hoặc đăng nhập bằng Google. Trọ Mate chỉ có một loại tài khoản người dùng: cùng một tài khoản vừa tìm phòng, vừa đăng tin cho thuê. Trước khi đăng tin hoặc liên hệ chủ trọ, tài khoản cần xác thực số điện thoại.`,
    quickReplies: ['Quên mật khẩu', 'Cách đăng tin cho thuê'],
  },
  {
    id: 'auto-repost',
    title: 'Tự đăng lại tin',
    triggers: ['tu dang lai', 'tu dong dang lai', 'gia han tin', 'tin het han', 'auto repost'],
    content: `### Tin hết hạn và tự đăng lại
Mỗi tin có thời hạn hiển thị; hết hạn thì tin tự ẩn khỏi kết quả tìm kiếm. Trong **Quản lý tin đăng**, bạn có thể bật **Tự động đăng lại** để hệ thống gia hạn tin khi hết hạn, hoặc tự đăng lại thủ công. Gói VIP hết hạn thì tin trở về tin thường.`,
    quickReplies: ['Bảng giá tin VIP', 'Đẩy tin là gì'],
    actions: [{ label: 'Quản lý tin đăng', url: '/quan-ly/tin-dang' }],
  },
  {
    id: 'about',
    title: 'Giới thiệu Trọ Mate',
    triggers: ['tro mate la gi', 'gioi thieu', 'ban la ai', 'ban lam duoc gi', 'tro ly lam duoc gi', 'giup duoc gi', 'chuc nang'],
    content: `### Trọ Mate và trợ lý AI
Trọ Mate là nền tảng tìm và đăng tin cho thuê phòng trọ. Mình là trợ lý AI của Trọ Mate, có thể:
- **Tìm phòng** theo khu vực, mốc địa điểm (trường, sân bay...), giá, diện tích, loại phòng, tiện ích; ví dụ "phòng gần IUH dưới 3 triệu có máy lạnh".
- **Lọc tiếp** theo ngữ cảnh: "rẻ hơn", "không cần máy lạnh", "còn ở Bình Thạnh thì sao".
- **So sánh** các phòng vừa gợi ý và **mở form đặt lịch** xem phòng.
- **Hướng dẫn** dùng Trọ Mate và chia sẻ kinh nghiệm thuê trọ.

Mình chỉ gợi ý phòng đang có thật trên hệ thống và sẽ nói rõ khi không có phòng khớp yêu cầu.`,
    quickReplies: ['Tìm phòng gần tôi', 'Kinh nghiệm đặt cọc an toàn', 'Cách đăng tin cho thuê'],
  },
  {
    id: 'not-supported',
    title: 'Tính năng chưa hỗ trợ',
    triggers: [
      'hoa don', 'lap hoa don', 'nhac no', 'zalo zns', 'zns', 'gach no', 'quan ly nguoi thue', 'quan ly khach thue',
      'chot dien nuoc', 'chot so dien', 'ghi dien nuoc', 'hop dong dien tu', 'ky hop dong online', 'danh gia phong',
      'review phong', 'cham sao', 'thu tien phong', 'thanh toan tien phong', 'tra tien phong qua', 'doanh thu',
    ],
    content: `### Tính năng Trọ Mate chưa hỗ trợ
Trọ Mate hiện **chưa có** các tính năng sau: lập hóa đơn điện nước, nhắc nợ, thu tiền phòng, quản lý người thuê, hợp đồng điện tử, và đánh giá phòng bằng sao. Đây là hướng phát triển tiếp theo của hệ thống.

Phiên bản hiện tại tập trung vào: tìm phòng (tìm kiếm, bản đồ, trợ lý AI), đăng tin có kiểm duyệt tự động, lưu tin, liên hệ và đặt lịch xem phòng, ví và các gói tin VIP.`,
    quickReplies: ['Trợ lý làm được gì', 'Cách đăng tin cho thuê', 'Cách đặt lịch xem phòng'],
  },
  {
    id: 'deposit-safety',
    title: 'Đặt cọc an toàn',
    triggers: ['dat coc', 'tien coc', 'mat coc', 'giu coc', 'coc phong', 'lua coc', 'kinh nghiem coc'],
    content: `### Đặt cọc an toàn
1. **Xem phòng trực tiếp trước khi cọc.** Không chuyển tiền "giữ chỗ" cho người chưa gặp hoặc phòng chưa xem.
2. **Xác minh người nhận cọc:** đối chiếu giấy tờ tùy thân với giấy tờ nhà hoặc giấy ủy quyền quản lý.
3. **Lập biên nhận cọc** ghi rõ số tiền, thời hạn giữ phòng, ngày bắt đầu thuê và điều kiện hoàn cọc.
4. **Mức cọc phổ biến** là một tháng tiền phòng; mức cao hơn nên được ghi rõ lý do trong hợp đồng.
5. **Giữ bằng chứng:** chuyển khoản thay vì tiền mặt, lưu tin nhắn trao đổi.

Thấy tin có dấu hiệu lừa cọc, bạn hãy dùng nút **Báo cáo** ở trang tin.`,
    quickReplies: ['Lưu ý khi ký hợp đồng thuê', 'Điều kiện hoàn cọc', 'Báo cáo tin sai sự thật'],
  },
  {
    id: 'contract',
    title: 'Hợp đồng thuê trọ',
    triggers: ['hop dong', 'ky hop dong', 'dieu khoan thue', 'giay to thue'],
    content: `### Lưu ý khi ký hợp đồng thuê trọ
1. **Đúng chủ thể:** người ký là chủ nhà hoặc người được ủy quyền hợp lệ.
2. **Chi phí ghi đầy đủ:** giá thuê và thời gian giữ giá, giá điện, giá nước, phí dịch vụ (rác, wifi, gửi xe...). Khoản nào không ghi thì dễ phát sinh tranh chấp.
3. **Thời hạn và báo trước:** thời hạn thuê, số ngày báo trước khi chấm dứt, điều kiện hoàn cọc.
4. **Biên bản bàn giao:** chỉ số điện nước lúc nhận phòng và hiện trạng thiết bị, kèm ảnh chụp.
5. **Quy định sinh hoạt:** giờ giấc, khách đến chơi, nuôi thú cưng, số người ở.

Đây là kinh nghiệm tham khảo, không thay thế tư vấn pháp lý cho trường hợp cụ thể.`,
    quickReplies: ['Kinh nghiệm đặt cọc an toàn', 'Biên bản bàn giao phòng', 'Giá điện nước phòng trọ'],
  },
  {
    id: 'utilities',
    title: 'Giá điện nước',
    triggers: ['gia dien', 'gia nuoc', 'tien dien', 'tien nuoc', 'dien nuoc', 'dien kinh doanh', 'gia dien nuoc'],
    content: `### Giá điện nước phòng trọ
- **Điện:** chủ nhà không được thu tiền điện của người thuê cao hơn giá bán lẻ điện sinh hoạt do Nhà nước quy định; hành vi thu cao hơn có thể bị xử phạt hành chính. Biểu giá bán lẻ được ngành điện công bố và điều chỉnh theo từng thời kỳ, bạn nên đối chiếu biểu giá mới nhất.
- **Nước:** tính theo đồng hồ (m³) hoặc khoán theo đầu người; nên yêu cầu ghi rõ cách tính trong hợp đồng.
- **Trên Trọ Mate:** nhiều tin ghi sẵn giá điện, nước, internet ở trang chi tiết để bạn so sánh trước khi đi xem.

Trước khi thuê, hãy hỏi rõ đơn giá và chụp lại chỉ số công tơ lúc nhận phòng. Thông tin trên mang tính tham khảo.`,
    quickReplies: ['Lưu ý khi ký hợp đồng thuê', 'Biên bản bàn giao phòng'],
  },
  {
    id: 'refund',
    title: 'Hoàn cọc',
    triggers: ['hoan coc', 'lay lai coc', 'tra coc', 'tra phong', 'chuyen di'],
    content: `### Hoàn cọc khi trả phòng
1. **Báo trước** đúng số ngày ghi trong hợp đồng (thường khoảng 30 ngày).
2. **Chốt chỉ số điện nước** cùng chủ trọ vào ngày trả phòng.
3. **Đối chiếu hiện trạng** với biên bản bàn giao lúc nhận phòng.
4. **Nhận lại cọc** sau khi trừ tiền điện nước kỳ cuối và chi phí hư hỏng do người thuê gây ra (nếu có).

Biên bản bàn giao và ảnh chụp lúc nhận phòng là căn cứ quan trọng nhất nếu có tranh chấp.`,
    quickReplies: ['Biên bản bàn giao phòng', 'Lưu ý khi ký hợp đồng thuê'],
  },
  {
    id: 'handover',
    title: 'Bàn giao phòng',
    triggers: ['ban giao', 'nhan phong', 'bien ban', 'kiem tra phong', 'di xem phong', 'xem phong can', 'kinh nghiem xem phong'],
    content: `### Xem phòng và nhận bàn giao
Khi đi xem và nhận phòng, bạn nên kiểm tra và ghi lại:
1. **Chỉ số điện, nước** tại thời điểm nhận (chụp ảnh).
2. **Tường, sàn, cửa:** vết nứt, thấm, ố có sẵn.
3. **Thiết bị:** máy lạnh, bình nóng lạnh, đèn, quạt, khóa cửa có hoạt động không.
4. **Nhà vệ sinh:** áp lực nước, thoát nước, rò rỉ.
5. **An ninh và tiện ích chung:** chỗ để xe, cổng, camera, giờ giấc.
6. **Chìa khóa, thẻ từ** được giao.

Nên đi xem vào cả ban ngày lẫn buổi tối để biết ánh sáng, tiếng ồn và an ninh khu vực.`,
    quickReplies: ['Kinh nghiệm đặt cọc an toàn', 'Lưu ý khi ký hợp đồng thuê'],
  },
  {
    id: 'photos',
    title: 'Chụp ảnh phòng',
    triggers: ['chup anh', 'anh phong', 'anh dep', 'hinh anh phong'],
    content: `### Chụp ảnh phòng để tin đăng hiệu quả
1. Chụp ban ngày, mở rèm và bật đèn.
2. Đứng ở góc phòng để lấy được toàn cảnh.
3. Dọn gọn đồ đạc trước khi chụp.
4. Chụp đủ các khu vực: chỗ ngủ, nhà vệ sinh, bếp, ban công hoặc cửa sổ, chỗ để xe.
5. Dùng ảnh thật, không chỉnh màu quá tay. Ảnh không phải phòng trọ có thể khiến tin bị từ chối khi kiểm duyệt.`,
    quickReplies: ['Cách đăng tin cho thuê', 'AI viết mô tả thế nào'],
  },
];

/** Lời mời tìm phòng ở cuối mỗi mục tư vấn: tư vấn xong thì dẫn người dùng về việc chính là tìm phòng. */
const ADVICE_SEARCH_REPLIES = ['Tìm phòng gần tôi', 'Phòng dưới 3 triệu có máy lạnh'];

/**
 * Cẩm nang tư vấn chung khi thuê trọ (ở ký túc xá hay ở trọ, ở ghép, ngân sách, an toàn...). Đây là kinh nghiệm
 * tham khảo viết thận trọng, không chứa số liệu thống kê; quy tắc ước lượng được nói rõ là để tham khảo.
 *
 * Tách riêng khỏi KNOWLEDGE_BASE: kho này chỉ được tra khi câu hỏi ĐÃ được xếp là xin lời khuyên, không tham gia
 * phân loại ý định, nên không thể kéo một yêu cầu tìm phòng (có khu vực, giá) sang nhánh hỏi đáp.
 */
export const ADVICE_KNOWLEDGE: KnowledgeEntry[] = [
  {
    id: 'advice-dorm-or-rent',
    title: 'Ở ký túc xá hay ở trọ',
    triggers: ['ky tuc xa', 'ki tuc xa', 'ktx', 'o noi tru', 'hay o tro', 'o tro hay', 'thue tro ben ngoai', 'ra ngoai thue'],
    content: `### Ở ký túc xá hay ở trọ
Không có lựa chọn đúng cho mọi người. Bạn có thể cân nhắc theo các tiêu chí sau:
- **Chi phí:** ký túc xá thường có mức phí thấp và ít khoản phát sinh; ở trọ cần tính thêm tiền cọc, điện, nước, internet, gửi xe.
- **Tự do và riêng tư:** ký túc xá có nội quy, giờ giấc chung và thường ở nhiều người một phòng; ở trọ tự chủ hơn nhưng bạn tự lo mọi việc.
- **Khoảng cách và an ninh:** ký túc xá thường nằm trong hoặc gần trường, có người quản lý; an ninh khi ở trọ phụ thuộc từng khu và từng chủ trọ.
- **Giai đoạn học:** nhiều bạn chọn ở ký túc xá năm đầu để quen trường, quen thành phố, rồi mới ra ngoài thuê khi đã rõ lịch học và chỗ làm thêm.

Nếu trường còn chỗ và bạn chưa quen thành phố, ký túc xá là bước khởi đầu dễ dàng. Nếu cần không gian riêng hoặc ký túc xá hết chỗ, hãy chọn phòng trọ gần trường và đi xem tận nơi trước khi đặt cọc.

**Bạn muốn mình tìm phòng trọ gần trường không?** Hãy cho mình biết tên trường hoặc khu vực và mức giá.`,
    quickReplies: ['Tìm phòng gần tôi', 'Phòng dưới 3 triệu có máy lạnh', 'Kinh nghiệm đặt cọc an toàn'],
  },
  {
    id: 'advice-roommate',
    title: 'Ở ghép với người khác',
    triggers: ['o ghep', 'o chung', 'nguoi la', 'ban cung phong', 'ghep phong', 'share phong', 'chia tien phong', 'tim ban o ghep', 'o cung nguoi'],
    content: `### Ở ghép với người khác
Ở ghép giúp giảm chi phí, nhưng nên thống nhất rõ từ đầu để tránh mâu thuẫn:
1. **Hợp đồng đứng tên ai:** hỏi chủ trọ có ghi tên tất cả người ở không. Nếu chỉ một người đứng tên, người đó chịu trách nhiệm với chủ trọ, nên các bạn cần thỏa thuận riêng với nhau.
2. **Tiền cọc:** ghi lại mỗi người góp bao nhiêu, và khi một người chuyển đi trước thì phần cọc xử lý thế nào.
3. **Chia tiền hằng tháng:** tiền phòng, điện, nước, internet chia đều hay theo mức dùng; ai đứng ra đóng cho chủ trọ và hạn chuyển tiền cho nhau.
4. **Giờ giấc và sinh hoạt:** giờ ngủ, giờ về, dẫn bạn về chơi, lịch dọn dẹp, đồ dùng chung.
5. **Với người chưa quen:** gặp trực tiếp và nói chuyện về thói quen sinh hoạt trước khi dọn vào; thời gian đầu nên cất giữ cẩn thận giấy tờ và đồ có giá trị.

Nên ghi các thỏa thuận này thành văn bản ngắn có chữ ký, hoặc tin nhắn xác nhận của tất cả mọi người.

**Nếu muốn, mình có thể tìm phòng phù hợp để ở ghép.** Bạn chỉ cần nêu khu vực, số người và mức giá.`,
    quickReplies: [...ADVICE_SEARCH_REPLIES, 'Lưu ý khi ký hợp đồng thuê'],
  },
  {
    id: 'advice-budget',
    title: 'Ngân sách tiền thuê theo thu nhập',
    triggers: ['thu nhap', 'phan tram thu nhap', 'bao nhieu phan tram', 'ngan sach thue', 'ngan sach', 'kha nang chi tra', 'tien thue chiem', 'luong bao nhieu', 'chi tieu hang thang'],
    content: `### Nên dành bao nhiêu tiền cho chỗ ở
Không có con số bắt buộc. Nhiều người dùng mức **khoảng 30% thu nhập** cho chỗ ở làm quy tắc tham khảo; sinh viên có thể tính trên tổng số tiền có mỗi tháng (gia đình hỗ trợ cộng làm thêm).

Cách tự tính cho sát với bạn:
1. Tính **tổng chi phí ở**, không chỉ giá phòng: tiền phòng, điện, nước, internet, gửi xe, phí dịch vụ.
2. Trừ trước các khoản cố định: ăn uống, đi lại, học phí hoặc khoản phải trả, và một khoản dự phòng.
3. Phần còn lại là mức tối đa nên chi cho chỗ ở. Nếu tổng chi phí ở vượt mức này, hãy cân nhắc ở ghép hoặc chọn khu xa trung tâm hơn.
4. Chuẩn bị thêm **tiền cọc** cho tháng đầu (thường khoảng một tháng tiền phòng, tùy chủ trọ).

**Bạn cho mình biết mức giá tối đa và khu vực,** mình sẽ tìm các phòng trong tầm tiền đó.`,
    quickReplies: [...ADVICE_SEARCH_REPLIES, 'Giá điện nước phòng trọ'],
  },
  {
    id: 'advice-women-safety',
    title: 'An toàn khi thuê trọ cho nữ',
    triggers: ['an toan cho nu', 'cho nu', 'ban nu', 'nu sinh', 'con gai', 'phu nu', 'an toan khi thue', 'o mot minh', 'thue tro an toan', 'phong tro an toan'],
    content: `### An toàn khi thuê trọ cho nữ
1. **Đi xem phòng vào ban ngày** và rủ thêm người đi cùng; nếu được, quay lại vào buổi tối để xem đường đi, đèn đường và mức độ vắng vẻ.
2. **Cửa và khóa:** cửa phòng chắc chắn, có khóa riêng; hỏi chủ trọ có thay ổ khóa khi đổi người thuê không; cửa sổ có song chắn.
3. **Cổng và camera:** khu trọ có cổng khóa, giờ đóng cổng rõ ràng, camera ở lối ra vào và chỗ để xe.
4. **Chủ trọ ở đâu:** chủ trọ hoặc người quản lý ở gần thường xử lý sự cố nhanh hơn; hỏi rõ ai giữ chìa khóa dự phòng và việc vào phòng khi bạn vắng mặt.
5. **Nội quy và hàng xóm:** khu chỉ cho nữ thuê, hoặc có quy định về khách ở qua đêm, giúp bạn yên tâm hơn.
6. **Không chuyển tiền cọc trước khi xem phòng tận nơi** và gặp đúng chủ trọ; cảnh giác với tin giá rẻ bất thường mà giục cọc gấp.
7. **Chia sẻ địa chỉ phòng** và lịch đi xem phòng cho người thân hoặc bạn bè.

**Mình có thể tìm phòng có camera an ninh ở khu vực bạn muốn.** Bạn chỉ cần nêu khu vực và mức giá.`,
    quickReplies: [...ADVICE_SEARCH_REPLIES, 'Kinh nghiệm đặt cọc an toàn'],
  },
  {
    id: 'advice-school-or-work',
    title: 'Gần trường hay gần chỗ làm',
    triggers: ['gan truong hay', 'gan cho lam', 'cho lam them', 'noi lam them', 'di lam them', 'gan cong ty', 'cho lam', 'thoi gian di chuyen', 'di lai', 'xe buyt'],
    content: `### Gần trường hay gần chỗ làm thêm
Hãy tính xem trong tuần bạn **đi nơi nào nhiều hơn**:
1. **Tần suất:** đếm số buổi đến trường và số ca làm mỗi tuần; ưu tiên gần nơi phải đến thường xuyên hơn.
2. **Thời gian và chi phí đi lại:** so sánh thời gian di chuyển giờ cao điểm, tiền xăng, gửi xe hoặc vé xe buýt. Phòng rẻ hơn nhưng ở xa đôi khi tốn hơn khi cộng cả tiền và thời gian đi lại.
3. **Giờ về khuya:** nếu ca làm kết thúc muộn, ở gần chỗ làm hoặc trên tuyến đường sáng, đông người sẽ an toàn hơn; nhớ hỏi giờ đóng cổng của khu trọ.
4. **Tính ổn định:** chỗ làm thêm có thể thay đổi, còn trường thì gắn bó nhiều năm. Nếu chưa chắc công việc, nhiều bạn chọn gần trường hoặc ở khoảng giữa hai nơi.

**Bạn cho mình biết tên trường hoặc khu vực làm thêm,** mình sẽ tìm phòng gần đó (có thể kèm bán kính, ví dụ trong 2 km).`,
    quickReplies: [...ADVICE_SEARCH_REPLIES, 'Kinh nghiệm xem phòng trọ'],
  },
  {
    id: 'advice-viewing-check',
    title: 'Những điểm dễ bỏ sót khi đi xem phòng',
    triggers: ['am moc', 'tham dot', 'tieng on', 'on ao', 'song dien thoai', 'song yeu', 'ap luc nuoc', 'mat nuoc', 'cup dien', 'ngap nuoc', 'bi ngap'],
    content: `### Những điểm dễ bỏ sót khi đi xem phòng
1. **Điện:** bật thử đèn, quạt, máy lạnh, ổ cắm; hỏi công tơ điện riêng hay chung và đơn giá.
2. **Nước:** mở vòi, xả bồn cầu để xem áp lực nước và thoát nước; hỏi khu này có hay mất nước không.
3. **Ẩm mốc, thấm dột:** nhìn góc trần, chân tường, phía sau tủ; mùi ẩm khi vừa mở cửa là dấu hiệu cần hỏi kỹ.
4. **Tiếng ồn:** để ý quán xá, công trình, đường lớn, phòng bên cạnh; nếu được, ghé lại vào buổi tối.
5. **Sóng điện thoại và internet:** kiểm tra sóng di động ngay trong phòng và hỏi internet đang dùng gói nào.
6. **Ngập nước:** hỏi hàng xóm xem mùa mưa khu này có bị ngập không.
7. **Chụp ảnh hiện trạng** khi xem và khi nhận phòng để làm căn cứ lúc trả phòng.

**Khi đã rõ tiêu chí, mình có thể tìm phòng theo khu vực và mức giá bạn muốn.**`,
    quickReplies: [...ADVICE_SEARCH_REPLIES, 'Biên bản bàn giao phòng'],
  },
  {
    id: 'advice-negotiate',
    title: 'Thương lượng giá thuê',
    triggers: ['thuong luong', 'tra gia', 'mac ca', 'giam gia', 'bot gia', 'ha gia', 'xin giam', 'deal gia', 'thoa thuan gia'],
    content: `### Thương lượng giá thuê
1. **Tham khảo giá trước:** so sánh vài phòng cùng khu, cùng diện tích và tiện ích để biết mức giá hợp lý trước khi nói chuyện với chủ trọ.
2. **Thương lượng cả gói, không chỉ giá phòng:** đơn giá điện nước, phí dịch vụ, gửi xe, internet, số tiền cọc.
3. **Đưa ra cam kết đổi lại:** ký hợp đồng dài hơn hoặc dọn vào sớm thường giúp dễ thương lượng hơn. Chỉ trả trước nhiều tháng khi đã có hợp đồng rõ ràng.
4. **Chọn thời điểm:** phòng đã trống một thời gian, hoặc ngoài mùa cao điểm nhập học, thường dễ thương lượng hơn.
5. **Lịch sự và cụ thể:** nêu mức bạn mong muốn và lý do (ví dụ phòng cần sửa vài chỗ).
6. **Ghi mọi thỏa thuận vào hợp đồng,** kể cả lời hứa sửa chữa hay miễn phí một khoản nào đó.

**Mình có thể tìm các phòng cùng khu vực và tầm diện tích để bạn so sánh giá.** Bạn chỉ cần nêu khu vực và mức giá.`,
    quickReplies: [...ADVICE_SEARCH_REPLIES, 'Lưu ý khi ký hợp đồng thuê'],
  },
];

export interface KnowledgeMatch {
  entry: KnowledgeEntry;
  score: number;
}

/** Mục sát câu hỏi nhất trong một kho; điểm là tổng độ dài các cụm kích hoạt khớp. */
function bestMatch(entries: KnowledgeEntry[], question: string): KnowledgeMatch | undefined {
  const words = toWords(question);
  let best: KnowledgeMatch | undefined;
  for (const entry of entries) {
    let score = 0;
    for (const trigger of entry.triggers) {
      if (hasPhrase(words, trigger)) score += trigger.length;
    }
    if (score > 0 && (!best || score > best.score)) best = { entry, score };
  }
  return best;
}

/** Tìm mục kiến thức sát câu hỏi nhất; điểm là tổng độ dài các cụm kích hoạt khớp. */
export function findKnowledge(question: string): KnowledgeMatch | undefined {
  return bestMatch(KNOWLEDGE_BASE, question);
}

/** Tìm mục cẩm nang tư vấn cho một câu xin lời khuyên (chỉ dùng sau khi đã phân loại ý định). */
export function findAdvice(question: string): KnowledgeMatch | undefined {
  return bestMatch(ADVICE_KNOWLEDGE, question);
}

/** Bản tóm tắt sự thật về hệ thống, đưa cho mô hình khi trả lời câu hỏi không có sẵn trong kho. */
export const PLATFORM_FACT_SHEET = KNOWLEDGE_BASE.map(
  (entry) => `[${entry.title}]\n${entry.content.replace(/^### .*\n/, '')}`,
).join('\n\n');
