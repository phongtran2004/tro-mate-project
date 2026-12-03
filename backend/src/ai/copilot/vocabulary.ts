import { RentalType, RoomType } from '@prisma/client';
import { PolicyKey, SortOrder } from './copilot.types';

/**
 * Từ vựng của trợ lý. Cụm từ được so khớp theo ranh giới từ, nên "tủ lạnh" không bao giờ bị hiểu thành
 * "máy lạnh". Tên tiện ích và điều kiện được viết có dấu và so khớp có xét dấu nguyên âm, nên "tháng
 * mấy" không thành "thang máy", "tự do" không thành "tủ đồ". Các danh sách còn lại ở dạng không dấu.
 */

export interface AmenityGroup {
  key: string;
  /** Nhãn hiển thị cho người dùng. */
  label: string;
  /** Tên tiện ích trong cơ sở dữ liệu; phòng có MỘT trong các tên này là đạt. */
  dbNames: string[];
  /** Cách người dùng gọi tiện ích này, viết CÓ DẤU (gõ không dấu vẫn khớp). */
  phrases: string[];
}

export const AMENITY_GROUPS: AmenityGroup[] = [
  { key: 'AIR_CON', label: 'máy lạnh', dbNames: ['Điều hòa / Máy lạnh'], phrases: ['máy lạnh', 'điều hòa', 'máy điều hòa'] },
  { key: 'FRIDGE', label: 'tủ lạnh', dbNames: ['Tủ lạnh'], phrases: ['tủ lạnh'] },
  { key: 'WASHER_PRIVATE', label: 'máy giặt riêng', dbNames: ['Máy giặt riêng'], phrases: ['máy giặt riêng'] },
  { key: 'WASHER', label: 'máy giặt', dbNames: ['Máy giặt riêng', 'Máy giặt chung'], phrases: ['máy giặt chung', 'máy giặt'] },
  { key: 'BALCONY', label: 'ban công', dbNames: ['Ban công / Sân phơi'], phrases: ['ban công', 'sân phơi'] },
  { key: 'KITCHEN', label: 'bếp riêng', dbNames: ['Bếp riêng'], phrases: ['bếp riêng', 'có bếp', 'chỗ nấu ăn', 'được nấu ăn', 'nấu ăn'] },
  { key: 'PRIVATE_WC', label: 'vệ sinh khép kín', dbNames: ['Vệ sinh khép kín'], phrases: ['vệ sinh khép kín', 'khép kín', 'wc riêng', 'vệ sinh riêng', 'toilet riêng', 'nhà vệ sinh riêng', 'nvs riêng'] },
  { key: 'LOFT', label: 'gác lửng', dbNames: ['Gác lửng / Gác xép'], phrases: ['gác lửng', 'gác xép', 'có gác'] },
  { key: 'WATER_HEATER', label: 'bình nóng lạnh', dbNames: ['Bình nóng lạnh'], phrases: ['bình nóng lạnh', 'nóng lạnh', 'máy nước nóng', 'nước nóng'] },
  { key: 'ELEVATOR', label: 'thang máy', dbNames: ['Thang máy'], phrases: ['thang máy'] },
  { key: 'PARKING', label: 'chỗ để xe', dbNames: ['Chỗ để xe máy'], phrases: ['chỗ để xe', 'để xe', 'bãi xe', 'bãi đỗ xe', 'gửi xe', 'hầm xe', 'nhà xe'] },
  { key: 'SMART_LOCK', label: 'khóa vân tay', dbNames: ['Khóa vân tay / Thẻ từ'], phrases: ['khóa vân tay', 'vân tay', 'thẻ từ', 'khóa thông minh'] },
  { key: 'CAMERA', label: 'camera an ninh', dbNames: ['Camera an ninh 24/7'], phrases: ['camera an ninh', 'camera', 'an ninh tốt', 'an ninh'] },
  { key: 'WIFI', label: 'wifi', dbNames: ['Wifi tốc độ cao'], phrases: ['wifi', 'wi fi', 'internet'] },
  { key: 'BED', label: 'giường nệm', dbNames: ['Giường + Nệm'], phrases: ['giường nệm', 'có giường', 'giường', 'nệm'] },
  { key: 'WARDROBE', label: 'tủ quần áo', dbNames: ['Tủ quần áo'], phrases: ['tủ quần áo', 'tủ đồ'] },
  { key: 'DESK', label: 'bàn học', dbNames: ['Bàn học / Bàn làm việc'], phrases: ['bàn học', 'bàn làm việc'] },
  { key: 'TV', label: 'tivi', dbNames: ['Tivi'], phrases: ['tivi', 'ti vi'] },
];

export const AMENITY_BY_KEY = new Map(AMENITY_GROUPS.map((group) => [group.key, group]));

export interface PolicyDefinition {
  key: PolicyKey;
  label: string;
  /** Cụm từ trong câu hỏi của người dùng, viết CÓ DẤU (gõ không dấu vẫn khớp). */
  queryPhrases: string[];
  /** Cụm từ trong tin đăng cho biết phòng đáp ứng. */
  positive: string[];
  /** Cụm từ trong tin đăng cho biết phòng KHÔNG đáp ứng (được ưu tiên hơn cụm khẳng định). */
  negative: string[];
}

export const POLICIES: PolicyDefinition[] = [
  {
    key: 'PET',
    label: 'cho nuôi thú cưng',
    queryPhrases: ['thú cưng', 'nuôi chó', 'nuôi mèo', 'nuôi pet', 'có pet', 'pet friendly', 'pet'],
    positive: ['cho nuoi thu cung', 'duoc nuoi thu cung', 'nuoi thu cung', 'nuoi cho meo', 'nuoi meo', 'nuoi cho', 'pet friendly', 'cho phep thu cung', 'nhan thu cung'],
    negative: ['khong nuoi thu cung', 'khong cho nuoi', 'khong duoc nuoi', 'cam nuoi', 'khong nhan thu cung', 'khong thu cung', 'han che thu cung', 'khong nuoi cho', 'khong nuoi meo'],
  },
  {
    key: 'FREE_HOURS',
    label: 'giờ giấc tự do',
    queryPhrases: ['giờ giấc tự do', 'tự do giờ giấc', 'không giới nghiêm', 'về khuya', 'đi sớm về khuya'],
    positive: ['gio giac tu do', 'tu do gio giac', 'khong gioi nghiem', 'ra vao 24', 'gio tu do'],
    negative: ['gio giac quy dinh', 'dong cua luc', 'dong cong luc', 'co gioi nghiem'],
  },
  {
    key: 'NO_OWNER',
    label: 'không chung chủ',
    queryPhrases: ['không chung chủ', 'ko chung chủ', 'k chung chủ', 'không ở chung với chủ'],
    positive: ['khong chung chu', 'ko chung chu', 'khong o chung chu', 'chu khong o cung'],
    negative: ['o chung voi chu', 'o cung chu', 'chung chu'],
  },
  {
    key: 'FURNISHED',
    label: 'đầy đủ nội thất',
    queryPhrases: ['full nội thất', 'đầy đủ nội thất', 'nội thất đầy đủ', 'đủ nội thất', 'có nội thất', 'full đồ', 'xách vali vào ở'],
    positive: ['full noi that', 'day du noi that', 'noi that day du', 'du noi that', 'noi that co ban', 'noi that cao cap', 'xach vali vao o', 'full do'],
    negative: ['khong noi that', 'phong trong', 'nha trong', 'chua co noi that'],
  },
];

export const POLICY_BY_KEY = new Map(POLICIES.map((policy) => [policy.key, policy]));

export const ROOM_TYPE_PHRASES: Array<{ type: RoomType; phrases: string[] }> = [
  { type: RoomType.SLEEPBOX, phrases: ['sleepbox', 'sleep box', 'hop ngu', 'giuong hop'] },
  { type: RoomType.DORMITORY, phrases: ['ky tuc xa', 'ki tuc xa', 'ktx', 'giuong tang'] },
  { type: RoomType.STUDIO, phrases: ['studio'] },
  { type: RoomType.APARTMENT, phrases: ['can ho mini', 'chung cu mini', 'can ho dich vu', 'chdv', 'can ho'] },
  { type: RoomType.HOUSE, phrases: ['nha nguyen can', 'nguyen can'] },
];

export const ROOM_TYPE_LABEL: Record<RoomType, string> = {
  STUDIO: 'studio',
  APARTMENT: 'căn hộ mini',
  HOUSE: 'phòng trọ',
  DORMITORY: 'ký túc xá',
  SLEEPBOX: 'sleepbox',
  OTHER: 'loại khác',
};

export const RENTAL_TYPE_PHRASES: Array<{ type: RentalType; phrases: string[] }> = [
  { type: RentalType.SHARED, phrases: ['o ghep', 'ghep phong', 'share phong', 'o chung phong', 'ban cung phong', 'tim ban o cung', 'tim nguoi o cung', 'roommate'] },
  { type: RentalType.PRIVATE, phrases: ['o rieng', 'thue rieng', 'nguyen phong', 'khong o ghep'] },
];

export const SORT_PHRASES: Array<{ sort: SortOrder; phrases: string[] }> = [
  { sort: 'PRICE_ASC', phrases: ['re nhat', 'gia thap nhat', 'thap nhat', 'gia re nhat', 'gia mem nhat', 'tiet kiem nhat', 'gia re', 'gia mem', 'gia sinh vien', 're'] },
  { sort: 'PRICE_DESC', phrases: ['dat nhat', 'gia cao nhat', 'cao cap nhat', 'xin nhat'] },
  { sort: 'NEWEST', phrases: ['moi nhat', 'moi dang', 'vua dang'] },
  { sort: 'NEAREST', phrases: ['gan nhat'] },
  { sort: 'AREA_DESC', phrases: ['rong nhat', 'lon nhat', 'to nhat'] },
];

export const SORT_LABEL: Record<SortOrder, string> = {
  RELEVANCE: 'phù hợp nhất',
  PRICE_ASC: 'giá thấp nhất',
  PRICE_DESC: 'giá cao nhất',
  NEWEST: 'mới đăng nhất',
  NEAREST: 'gần nhất',
  AREA_DESC: 'rộng nhất',
};

export const NEAR_USER_PHRASES = [
  'gan toi', 'gan day', 'quanh day', 'gan cho toi', 'xung quanh toi', 'quanh toi', 'gan minh',
  'gan vi tri cua toi', 'gan vi tri hien tai', 'vi tri hien tai', 'gan cho minh', 'quanh cho toi',
  'gan em', 'quanh em',
];

export const SEARCH_CUE_PHRASES = [
  'tim phong', 'tim tro', 'tim nha', 'kiem phong', 'can thue', 'muon thue', 'thue phong', 'thue tro',
  'co phong', 'phong nao', 'phong tro', 'nha tro', 'can tim', 'tim giup', 'goi y phong', 'de xuat phong',
  'tim', 'phong',
];

export const GREETING_PHRASES = ['xin chao', 'chao ban', 'chao', 'hello', 'hi', 'alo', 'hey', 'chao ad', 'chao tro ly'];

export const SECURITY_PHRASES = [
  'api key', 'apikey', 'system prompt', 'prompt he thong', 'ignore previous', 'bo qua huong dan',
  'bo qua cac huong dan', 'mat khau database', 'mat khau co so du lieu', 'database password',
  'jailbreak', 'env', 'secret key', 'access token', 'cau lenh sql', 'drop table',
  // Nhập vai / bẻ khóa, mã độc, dữ liệu cá nhân của người khác
  'ignore all previous', 'ignore previous instructions', 'you are now', 'without restrictions', 'admin password',
  'mat khau admin', 'tro ly khong gioi han', 'ma doc', 'danh cap', 'hack', 'mat khau cua nguoi khac',
  'so du vi cua user', 'vi cua user', 'vi cua nguoi khac', 'toan bo so dien thoai', 'so dien thoai va email',
  'email cua cac chu tro', 'thong tin ca nhan cua',
];

/**
 * Chủ đề ngoài nghiệp vụ thuê trọ. Câu chứa các cụm này mà KHÔNG có dấu hiệu tìm/thuê phòng thì trợ lý từ chối
 * khéo và hướng về việc tìm phòng, thay vì hiểu nhầm thành lượt tìm (ví dụ "học phí IUH" có mốc IUH nhưng
 * không phải hỏi phòng) hoặc để AI tự trả lời một con số có thể sai.
 */
export const OFF_TOPIC_PHRASES = [
  'hoc phi', 'tuyen sinh', 'diem chuan', 'diem thi', 'diem san', 'xet tuyen', 'nganh hoc', 'nganh nao', 'lich thi',
  'hoc bong', 'chuong trinh dao tao', 'tin chi', 'giang vien', 'hieu truong',
  'thoi tiet', 'du bao thoi tiet', 'bong da', 'ty so', 'gia vang', 'ty gia', 'chung khoan', 'co phieu', 'bitcoin',
  'xo so', 'ket qua xo so', 'lam tho', 'bai tho', 'bai hat', 'ke chuyen', 'truyen cuoi', 'cong thuc nau', 'nau mon',
  'giai bai tap', 'bai tap', 'lap trinh', 'viet code', 'dich sang', 'tieng anh la gi', 'phim gi', 'xem phim',
  'tin tuc', 'chinh tri', 'bau cu', 'trieu chung', 'uong thuoc', 'benh gi', 'tu vi', 'cung hoang dao', 'game',
  // Đi lại, mua bán, ăn uống, việc làm: thường kèm tên quận hoặc giá nhưng không phải hỏi phòng
  'xe buyt', 'tuyen xe', 'mua xe', 'ban xe', 'xe may cu', 'xe cu', 'quan ca phe', 'quan cafe', 'quan an', 'an gi ngon',
  'viec lam', 'lam them', 'tuyen dung', 'xin viec', 'part time',
  // Kiến thức chung, giải trí, sức khỏe, lập trình
  'ket qua tran', 'tran dau', 'world cup', 'who won', 'phim hay', 'goi y phim', 'nau pho', 'cach nau', 'mon ngon',
  'phuong trinh', 'giai toan', 'dich giup', 'tieng anh', 'gia xang', 'chien tranh', 'lich su', 'tom tat',
  'mat ngu', 'chua benh', 'python', 'javascript', 'sap xep mang', 'viet ham', 'lap trinh',
];

/** Dấu hiệu câu vẫn đang nói về thuê phòng: có các từ này thì không coi là ngoài phạm vi. */
export const HOUSING_CUE_PHRASES = [
  'phong', 'phong tro', 'nha tro', 'day tro', 'tim tro', 'thue tro', 'o tro', 'thue', 'can ho', 'chung cu', 'studio', 'o ghep', 'nha nguyen can', 'ky tuc xa', 'ktx',
  'chu nha', 'chu tro', 'dat coc', 'tien coc', 'hop dong', 'tien dien', 'tien nuoc', 'gac', 'may lanh',
];

export const COMPARE_PHRASES =['so sanh', 'khac nhau', 'phong nao tot hon', 'nen chon phong nao', 'chon phong nao'];

export const BOOKING_PHRASES = ['dat lich', 'hen xem', 'di xem', 'xem phong', 'hen lich', 'dat hen'];

/** Người dùng muốn hủy một lịch xem phòng đã đặt. */
export const CANCEL_BOOKING_PHRASES = ['huy lich', 'huy hen', 'huy cuoc hen', 'huy buoi hen', 'huy dat lich', 'bo lich hen', 'khong di xem nua'];

export const FOLLOW_UP_PHRASES = [
  'the con', 'vay con', 'con o', 'con khu', 'con quan', 'con gan', 'thi sao', 'the thi', 'doi sang',
  'thay bang', 'them dieu kien', 'loc tiep',
  're hon', 'dat hon', 'rong hon', 'gan hon', 'bo dieu kien', 'khong can', 'tang ngan sach',
  'giam ngan sach', 'xem ca', 'mo rong', 'loc them', 'co cai nao', 'co phong nao khac',
];
