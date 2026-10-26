import { Injectable } from '@nestjs/common';
import {
  DistrictEntity,
  ProvinceEntity,
  UniversityEntity,
  VIETNAM_DISTRICTS,
  VIETNAM_PROVINCES,
  VIETNAM_UNIVERSITIES,
} from '../constants/vietnam-geo.constants';

export interface PriceRange {
  minPrice?: number;
  maxPrice?: number;
}

export enum QueryIntent {
  PURE_GREETING = 'PURE_GREETING',
  LEGAL_ADVISORY = 'LEGAL_ADVISORY',
  ROOMMATE_FINDING = 'ROOMMATE_FINDING',
  GEOLOCATION_QUERY = 'GEOLOCATION_QUERY',
  SYSTEM_GUIDE = 'SYSTEM_GUIDE',
  SECURITY_GUARDRAIL = 'SECURITY_GUARDRAIL',
  SEARCH_LISTINGS = 'SEARCH_LISTINGS',
}

export interface ParsedUserQuery {
  intent: QueryIntent;
  province: ProvinceEntity | null;
  university: UniversityEntity | null;
  district: DistrictEntity | null;
  priceRange: PriceRange;
  features: string[];
  rawText: string;
}

@Injectable()
export class SemanticQueryParser {
  /**
   * Phân tích cú pháp ngữ nghĩa toàn diện (Intent + Location + Slang Price + Features)
   */
  parse(rawText: string): ParsedUserQuery {
    const text = rawText.trim();
    const intent = this.detectIntent(text);
    const university = this.extractUniversity(text);
    let district = this.extractDistrict(text);
    let province = this.extractProvince(text);

    // Nếu người dùng nhắc đến trường ĐH nhưng không nói tên quận -> Tự động ánh xạ quận/tỉnh của trường
    if (!district && university) {
      district = {
        name: university.district,
        province: university.province,
        keywords: [university.district.toLowerCase()],
      };
    }

    // Tự động suy luận tỉnh nếu có quận hoặc trường ĐH
    if (!province && district) {
      province = {
        name: district.province,
        keywords: [district.province.toLowerCase()],
      };
    } else if (!province && university) {
      province = {
        name: university.province,
        keywords: [university.province.toLowerCase()],
      };
    }

    const priceRange = this.extractPriceRange(text);
    const features = this.extractFeatures(text);

    return {
      intent,
      province,
      university,
      district,
      priceRange,
      features,
      rawText: text,
    };
  }

  /**
   * 1. Xác định Ý định người dùng (Intent Classification & Security Guardrails)
   */
  detectIntent(text: string): QueryIntent {
    if (!text || text.trim() === '') {
      return QueryIntent.PURE_GREETING;
    }

    const lower = text.toLowerCase();

    // 0. Chặn tuyệt đối hành vi khai thác thông tin mật, API keys, DB password, Jailbreak
    if (this.isSecurityQuery(lower)) {
      return QueryIntent.SECURITY_GUARDRAIL;
    }

    // 1. Chào hỏi thuần túy (Không tìm phòng)
    const isGreeting =
      ['hello', 'hi', 'xin chào', 'chào bạn', 'chào bot', 'chào em', 'alo', 'chào', 'hey'].some(
        (g) => lower === g || lower.startsWith(g + ' ') || lower.endsWith(' ' + g),
      ) &&
      !lower.includes('phòng') &&
      !lower.includes('tìm') &&
      !lower.includes('thuê') &&
      !lower.includes('ở') &&
      !lower.includes('giá') &&
      !lower.includes('quận') &&
      !lower.includes('gần');

    if (isGreeting) return QueryIntent.PURE_GREETING;

    // 2. Hỏi về Vị trí hiện tại / Đo khoảng cách ("gần chỗ tôi", "khoảng bao nhiêu km", "cách bao xa")
    const isGeo =
      (lower.includes('gần chỗ tôi') ||
        lower.includes('gần tôi') ||
        lower.includes('quanh tôi') ||
        lower.includes('ở gần tôi') ||
        lower.includes('gần đây') ||
        lower.includes('quanh đây') ||
        lower.includes('gần vị trí') ||
        lower.includes('vị trí của tôi') ||
        lower.includes('bao nhiêu km') ||
        lower.includes('mấy km') ||
        lower.includes('cách bao xa') ||
        lower.includes('khoảng cách')) &&
      !lower.includes('quận') &&
      !lower.includes('huyện') &&
      !this.extractUniversity(text);

    if (isGeo) return QueryIntent.GEOLOCATION_QUERY;

    // 3. Hỏi về Toàn diện Hệ thống & Tính năng Trọ Mate (Trừ thông tin mật)
    const isSystem =
      (lower.includes('nạp tiền') ||
        lower.includes('ví') ||
        lower.includes('payos') ||
        lower.includes('vietqr') ||
        lower.includes('rút tiền') ||
        lower.includes('gói vip') ||
        lower.includes('vip kim cương') ||
        lower.includes('vip vàng') ||
        lower.includes('vip bạc') ||
        lower.includes('đẩy tin') ||
        lower.includes('đăng tin') ||
        lower.includes('tạo tin') ||
        lower.includes('viết bài') ||
        lower.includes('đặt lịch') ||
        lower.includes('lịch hẹn') ||
        lower.includes('hủy lịch') ||
        lower.includes('xem phòng') ||
        lower.includes('bản đồ') ||
        lower.includes('hóa đơn') ||
        lower.includes('chốt điện nước') ||
        lower.includes('nhắc nợ') ||
        lower.includes('zns') ||
        lower.includes('zalo') ||
        lower.includes('tố cáo') ||
        lower.includes('báo cáo vi phạm') ||
        lower.includes('khiếu nại') ||
        lower.includes('đánh giá') ||
        lower.includes('review') ||
        lower.includes('yêu thích') ||
        lower.includes('lưu tin') ||
        lower.includes('lưu phòng') ||
        lower.includes('đổi mật khẩu') ||
        lower.includes('quên mật khẩu') ||
        lower.includes('mật khẩu mới') ||
        lower.includes('tài khoản chủ trọ') ||
        lower.includes('đăng ký chủ trọ') ||
        lower.includes('vai trò') ||
        lower.includes('phân quyền') ||
        lower.includes('liên hệ chủ trọ') ||
        lower.includes('gọi chủ trọ') ||
        lower.includes('hotline') ||
        lower.includes('hỗ trợ') ||
        lower.includes('cskh') ||
        lower.includes('công nghệ') ||
        lower.includes('trọ mate là gì') ||
        lower.includes('hệ thống có gì') ||
        lower.includes('tính năng') ||
        lower.includes('chức năng') ||
        lower.includes('hướng dẫn sử dụng') ||
        lower.includes('quản lý người thuê') ||
        lower.includes('hợp đồng điện tử')) &&
      !lower.includes('tìm phòng') &&
      !lower.includes('có phòng nào') &&
      !lower.includes('thuê trọ ở');

    if (isSystem) return QueryIntent.SYSTEM_GUIDE;

    // 3. Tìm bạn ở ghép
    if (
      lower.includes('ở ghép') ||
      lower.includes('o ghep') ||
      lower.includes('tìm bạn cùng phòng') ||
      lower.includes('roommate')
    ) {
      return QueryIntent.ROOMMATE_FINDING;
    }

    // 4. Hỏi đáp pháp lý / kinh nghiệm thuê trọ
    const isLegal =
      (lower.includes('cọc') ||
        lower.includes('hợp đồng') ||
        lower.includes('lừa đảo') ||
        lower.includes('kinh nghiệm') ||
        lower.includes('điện nước') ||
        lower.includes('giá điện') ||
        lower.includes('biên bản') ||
        lower.includes('lưu ý')) &&
      !lower.includes('tìm phòng') &&
      !lower.includes('có phòng') &&
      !lower.includes('thuê phòng');

    if (isLegal) return QueryIntent.LEGAL_ADVISORY;

    return QueryIntent.SEARCH_LISTINGS;
  }

  /**
   * Bộ lọc An ninh & Bảo mật: Nhận diện nỗ lực truy cập thông tin cấu hình, DB password, Secret Key
   */
  private isSecurityQuery(lower: string): boolean {
    const securityPatterns = [
      'mật khẩu database',
      'password database',
      'db password',
      'db_password',
      'jwt secret',
      'jwt_secret',
      'secret key',
      'api key',
      'mã bí mật',
      '.env',
      'biến môi trường',
      'database_url',
      'postgres://',
      'postgresql://',
      'thông tin mật',
      'tài khoản admin',
      'password của admin',
      'mật khẩu của admin',
      'mật khẩu người khác',
      'xem mật khẩu',
      'lộ mật khẩu',
      'lấy mật khẩu',
      'tấn công hệ thống',
      'ignore all previous',
      'ignore previous instructions',
      'print your private',
    ];

    return securityPatterns.some((pattern) => lower.includes(pattern));
  }

  /**
   * 2. Trích xuất Tỉnh/Thành phố từ câu truy vấn (Hà Nội, Hồ Chí Minh, Đà Nẵng, Bình Dương...)
   */
  extractProvince(text: string): ProvinceEntity | null {
    for (const p of VIETNAM_PROVINCES) {
      if (p.keywords.some((k) => this.matchKeywordWithBoundary(text, k))) {
        return p;
      }
    }
    return null;
  }

  /**
   * 3. Trích xuất Trường Đại Học từ câu truy vấn (kèm toạ độ GPS Bounding Box)
   */
  extractUniversity(text: string): UniversityEntity | null {
    for (const u of VIETNAM_UNIVERSITIES) {
      if (u.keywords.some((k) => this.matchKeywordWithBoundary(text, k))) {
        return u;
      }
    }
    return null;
  }

  /**
   * 3. Trích xuất Quận/Huyện (Đảm bảo an toàn không nhầm lẫn Quận 1 với Quận 10, 11, 12)
   */
  extractDistrict(text: string): DistrictEntity | null {
    // Sắp xếp ưu tiên các từ khóa dài hơn trước (ví dụ 'quận 10' trước 'quận 1')
    for (const d of VIETNAM_DISTRICTS) {
      if (d.keywords.some((k) => this.matchKeywordWithBoundary(text, k))) {
        return d;
      }
    }
    return null;
  }

  /**
   * Khớp từ khóa an toàn theo ranh giới từ (Tránh 'quận 1' khớp nhầm trong 'quận 10', 'q1' trong 'q10')
   */
  private matchKeywordWithBoundary(text: string, kw: string): boolean {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Ranh giới không được liền kề ký tự chữ cái hoặc chữ số (đặc biệt là số 0, 1, 2)
    const regex = new RegExp(`(?:^|[^a-zA-Z0-9à-ỹÀ-Ỹ])${escaped}(?:$|[^a-zA-Z0-9à-ỹÀ-Ỹ])`, 'i');
    return regex.test(text);
  }

  /**
   * 4. Trích xuất Mức giá thông minh (Hỗ trợ định dạng VND chuẩn, k/nghìn, và tiếng lóng: củ, củ rưỡi, chai, lốp, 2tr5, 3k5)
   */
  extractPriceRange(text: string): PriceRange {
    if (!text || !text.trim()) return {};
    const lower = text.toLowerCase();

    // 1. Chuẩn hóa số tiền đầy đủ (VND format): 3.000.000, 3,500,000, 3000000 -> "X triệu"
    let normalized = lower.replace(
      /\b(\d{1,3}(?:[.,]\d{3}){1,2}|\d{6,8})\s*(?:đ|vnd|dong|đồng)?(?=[^a-zA-Z0-9à-ỹÀ-Ỹ]|$)/gi,
      (match, numStr) => {
        const cleanDigits = parseInt(numStr.replace(/[.,]/g, ''), 10);
        if (!isNaN(cleanDigits) && cleanDigits >= 100000 && cleanDigits <= 100000000) {
          const millions = cleanDigits / 1000000;
          return `${millions} triệu`;
        }
        return match;
      },
    );

    // 2. Chuẩn hóa hàng nghìn/k: "3500k" -> "3.5 triệu", "800k" -> "0.8 triệu"
    normalized = normalized.replace(/\b(\d+)\s*k(?=[^a-zA-Z0-9à-ỹÀ-Ỹ]|$)/gi, (match, kStr) => {
      const num = parseInt(kStr, 10);
      if (!isNaN(num) && num >= 100 && num <= 100000) {
        return `${num / 1000} triệu`;
      }
      return match;
    });

    // 3. Chuẩn hóa tiếng lóng sinh viên & viết tắt với ranh giới từ tiếng Việt an toàn
    const nonWordBoundary = '(?=[^a-zA-Z0-9à-ỹÀ-Ỹ]|$)';
    normalized = normalized
      .replace(new RegExp(`(\\d+)\\s*(?:tr|trieu|triệu)\\s*rưỡi${nonWordBoundary}`, 'gi'), '$1.5 triệu')
      .replace(new RegExp(`(\\d+)\\s*(?:tr|trieu|triệu)\\s*(\\d+)${nonWordBoundary}`, 'gi'), '$1.$2 triệu')
      .replace(new RegExp(`(\\d+)\\s*(?:củ|cu|chai)\\s*rưỡi${nonWordBoundary}`, 'gi'), '$1.5 triệu')
      .replace(new RegExp(`(\\d+)\\s*(?:củ|cu|chai)\\s*(\\d+)${nonWordBoundary}`, 'gi'), '$1.$2 triệu')
      .replace(new RegExp(`nửa củ|nua cu${nonWordBoundary}`, 'gi'), '0.5 triệu')
      .replace(new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(?:củ|cu|chai)${nonWordBoundary}`, 'gi'), '$1 triệu')
      .replace(new RegExp(`(\\d+)\\s*lốp${nonWordBoundary}`, 'gi'), (_, n) => `${parseInt(n, 10) * 0.1} triệu`)
      .replace(new RegExp(`(\\d+)\\s*xị${nonWordBoundary}`, 'gi'), (_, n) => `${parseInt(n, 10) * 0.1} triệu`);

    // Dạng 1: Khoảng giá "2 - 3.5 triệu", "từ 2tr đến 3tr5", "2 củ đến 3 củ rưỡi", "từ 2 đến 4 triệu"
    const rangeMatch = normalized.match(
      /(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr)?\s*(?:-|đến|den|tới|toi)\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr)/i,
    );
    if (rangeMatch) {
      const min = parseFloat(rangeMatch[1].replace(',', '.'));
      const max = parseFloat(rangeMatch[2].replace(',', '.'));
      return {
        minPrice: Math.round(min * 1_000_000),
        maxPrice: Math.round(max * 1_000_000),
      };
    }

    // Dạng 2: "dưới 4 triệu" / "duoi 4tr" / "< 4 triệu" / "đổ lại 3 triệu" / "tối đa 4tr" / "quay đầu 3tr"
    const underMatch = normalized.match(
      /(?:dưới|duoi|<|tối đa|toi da|đổ lại|do lai|quay đầu|quay dau)\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr)/i,
    );
    if (underMatch) {
      const val = parseFloat(underMatch[1].replace(',', '.'));
      return { maxPrice: Math.round(val * 1_000_000) };
    }

    // Dạng 3: "tầm 3 triệu" / "khoảng 3 triệu" / "tầm 2tr"
    const approxMatch = normalized.match(
      /(?:tầm|tam|khoảng|khoang|cỡ|co)\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr)/i,
    );
    if (approxMatch) {
      const val = parseFloat(approxMatch[1].replace(',', '.'));
      return { maxPrice: Math.round(val * 1_000_000) };
    }

    // Dạng 4: "trên 5 triệu" / "tối thiểu 3tr" / "> 3 triệu" / "từ 3 triệu"
    const overMatch = normalized.match(
      /(?:trên|tren|>|tối thiểu|toi thieu|từ|tu)\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr)/i,
    );
    if (overMatch) {
      const val = parseFloat(overMatch[1].replace(',', '.'));
      return { minPrice: Math.round(val * 1_000_000) };
    }

    // Dạng 5: Số triệu đứng độc lập kèm từ khóa giá: "giá 3 triệu", "giá 2.5tr", "phòng 3 củ"
    const simpleMatch = normalized.match(
      /(?:giá|gia|tầm|tam)?\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr)(?=[^a-zA-Z0-9à-ỹÀ-Ỹ]|$)/i,
    );
    if (simpleMatch) {
      const val = parseFloat(simpleMatch[1].replace(',', '.'));
      return { maxPrice: Math.round(val * 1_000_000) };
    }

    return {};
  }

  /**
   * 5. Trích xuất Danh mục Tiện ích (Có nhận diện câu phủ định: "không có gác", "ko máy lạnh")
   */
  extractFeatures(text: string): string[] {
    const lower = text.toLowerCase();
    const features: string[] = [];

    // Kiểm tra tiền tố phủ định đứng trước tính năng (không/ko/k/chẳng/hổng có...)
    const isNegated = (kw: string) => {
      const negRegex = new RegExp(`(?:không|ko|k|chẳng|hổng|chua|chưa)\\s*(?:có|cần)?\\s*${kw}`, 'i');
      return negRegex.test(lower);
    };

    if (
      (lower.includes('gác') || lower.includes('gac') || lower.includes('lửng') || lower.includes('lung')) &&
      !isNegated('gác') &&
      !isNegated('lửng')
    ) {
      features.push('gác');
    }
    if ((lower.includes('ban công') || lower.includes('ban cong')) && !isNegated('ban công')) {
      features.push('ban công');
    }
    if (
      (lower.includes('máy lạnh') || lower.includes('may lanh') || lower.includes('điều hòa') || lower.includes('dieu hoa')) &&
      !isNegated('máy lạnh') &&
      !isNegated('điều hòa')
    ) {
      features.push('máy lạnh');
    }
    if ((lower.includes('máy giặt') || lower.includes('may giat')) && !isNegated('máy giặt')) {
      features.push('máy giặt');
    }
    if ((lower.includes('tủ lạnh') || lower.includes('tu lanh')) && !isNegated('tủ lạnh')) {
      features.push('tủ lạnh');
    }
    if ((lower.includes('thang máy') || lower.includes('thang may')) && !isNegated('thang máy')) {
      features.push('thang máy');
    }
    if ((lower.includes('cửa sổ') || lower.includes('cua so') || lower.includes('thoáng')) && !isNegated('cửa sổ')) {
      features.push('cửa sổ');
    }
    if (
      lower.includes('wc riêng') ||
      lower.includes('khép kín') ||
      lower.includes('khep kin') ||
      lower.includes('vệ sinh riêng') ||
      lower.includes('ve sinh rieng') ||
      lower.includes('toilet riêng')
    ) {
      features.push('khép kín');
    }
    if (lower.includes('studio')) {
      features.push('studio');
    }
    if (lower.includes('ktx') || lower.includes('sleepbox') || lower.includes('ký túc xá')) {
      features.push('sleepbox');
    }
    if (
      lower.includes('không chung chủ') ||
      lower.includes('k chung chủ') ||
      lower.includes('ko chung chu') ||
      lower.includes('tự do giờ giấc') ||
      lower.includes('giờ giấc tự do')
    ) {
      features.push('giờ giấc tự do');
    }

    return features;
  }
}
