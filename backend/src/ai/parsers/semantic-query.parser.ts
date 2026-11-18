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
  isCheapestFirst?: boolean;
}

export enum QueryIntent {
  PURE_GREETING = 'PURE_GREETING',
  LEGAL_ADVISORY = 'LEGAL_ADVISORY',
  ROOMMATE_FINDING = 'ROOMMATE_FINDING',
  GEOLOCATION_QUERY = 'GEOLOCATION_QUERY',
  USER_ACTION = 'USER_ACTION',
  SYSTEM_GUIDE = 'SYSTEM_GUIDE',
  SECURITY_GUARDRAIL = 'SECURITY_GUARDRAIL',
  SEARCH_LISTINGS = 'SEARCH_LISTINGS',
  ROOM_REFERENCE = 'ROOM_REFERENCE',
  COST_ESTIMATION = 'COST_ESTIMATION',
  CHITCHAT_EMOTION = 'CHITCHAT_EMOTION',
}

export type UserActionType =
  | 'WALLET_BALANCE'
  | 'WALLET_DEPOSIT'
  | 'VIP_PACKAGE'
  | 'INVOICE_MANAGEMENT'
  | 'VIEW_APPOINTMENTS'
  | 'BOOK_APPOINTMENT'
  | 'CREATE_LISTING'
  | 'NEAR_ME_MAP';

export interface ParsedUserQuery {
  intent: QueryIntent;
  actionType?: UserActionType;
  actionPayload?: {
    time?: string;
    date?: string;
    targetListingQuery?: string;
    depositAmount?: number;
  };
  province: ProvinceEntity | null;
  university: UniversityEntity | null;
  district: DistrictEntity | null;
  priceRange: PriceRange;
  features: string[];
  rawText: string;
  targetRoomIndex?: number;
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

    // NGUYÊN TẮC NHẤT QUÁN THỨ BẬC ĐỊA LÝ (Hierarchical Geo Consistency):
    // 1. Nếu có Quận/Huyện, Tỉnh/Thành PHẢI trực thuộc Quận/Huyện đó (district.province).
    // Nếu province được trích xuất (từ fuzzy match hoặc xung đột) mà không trùng với district.province:
    // Kiểm tra xem người dùng có thực sự gõ đích danh province đó không (exact boundary match).
    // Nếu không (hoặc là do fuzzy sai lệch), buộc phải gán province theo district.province.
    if (district) {
      if (!province) {
        province = {
          name: district.province,
          keywords: [district.province.toLowerCase()],
        };
      } else if (district.province.toLowerCase() !== province.name.toLowerCase()) {
        const lowerText = text.toLowerCase();
        const hasExactProvince = province.keywords.some((k) => this.matchKeywordWithBoundary(lowerText, k));
        if (!hasExactProvince) {
          province = {
            name: district.province,
            keywords: [district.province.toLowerCase()],
          };
        }
      }
    } else if (!province && university) {
      province = {
        name: university.province,
        keywords: [university.province.toLowerCase()],
      };
    }

    const priceRange = this.extractPriceRange(text);
    const features = this.extractFeatures(text);
    const actionType = this.detectAction(text.toLowerCase()) || undefined;
    const targetRoomIndex = this.extractTargetRoomIndex(text);

    // Trích xuất tham số chi tiết cho Function Calling (Booking, Deposit, Appointment)
    let actionPayload: ParsedUserQuery['actionPayload'] = undefined;
    if (actionType === 'BOOK_APPOINTMENT') {
      let timeMatch = text.match(/(?:lúc\s*)?(\d{1,2})(?:h|:)(\d{2})?(?:\s*(?:sáng|chiều|tối))?/i);
      let timeStr = '09:00';
      if (timeMatch) {
        const hour = parseInt(timeMatch[1], 10);
        const minute = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
        const isPm = /chiều|tối/i.test(timeMatch[0]) && hour < 12;
        const finalHour = isPm ? hour + 12 : hour;
        timeStr = `${String(finalHour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      } else {
        const simpleHourMatch = text.match(/(\d{1,2})\s*(?:h|giờ)/i);
        if (simpleHourMatch) {
          const hour = parseInt(simpleHourMatch[1], 10);
          timeStr = `${String(hour).padStart(2, '0')}:00`;
        }
      }

      // Trích xuất tên phòng / đường phố / tiêu đề phòng cần đặt lịch
      let targetQuery = text
        .replace(/(?:tôi\s*)?(?:muốn\s*)?(?:đặt|book|lên|hẹn)?\s*(?:lịch\s*)?(?:hẹn)?\s*(?:xem\s*)?(?:phòng)?\s*(?:lúc\s*)?\d{1,2}(?:h\d{0,2}|:\d{2}|(?:\s*giờ))?\s*(?:sáng|chiều|tối)?\s*(?:cho\s*)?(?:phòng)?/gi, '')
        .trim();
      targetQuery = targetQuery.replace(/^(?:cho|ở|tại|phòng)\s+/i, '').trim();

      actionPayload = {
        time: timeStr,
        targetListingQuery: targetQuery,
      };
    } else if (actionType === 'WALLET_DEPOSIT') {
      const depositAmount = this.extractDepositAmount(text);
      actionPayload = {
        depositAmount,
      };
    }

    return {
      intent: actionType ? QueryIntent.USER_ACTION : intent,
      actionType,
      actionPayload,
      province,
      university,
      district,
      priceRange,
      features,
      rawText: text,
      targetRoomIndex,
    };
  }

  /**
   * Trích xuất số tiền nạp từ câu hỏi (ví dụ: "nạp 50k" -> 50000, "100k" -> 100000, "1tr" -> 1000000, "50.000" -> 50000)
   */
  extractDepositAmount(text: string): number | undefined {
    // 1. Dạng 50k, 100k, 200k, 500k, 50 nghìn, 100 ngàn
    const kMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:k|nghìn|ngàn)\b/i);
    if (kMatch) {
      return Math.round(parseFloat(kMatch[1]) * 1000);
    }

    // 2. Dạng 1tr, 2 triệu, 1.5tr, 2 củ
    const trMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:tr|triệu|trieu|củ|cu|m)\b/i);
    if (trMatch) {
      return Math.round(parseFloat(trMatch[1]) * 1000000);
    }

    // 3. Dạng số có dấu chấm/phẩy: 50.000, 100.000, 500.000, hoặc số thuần: 50000, 100000
    const rawNumberMatch = text.match(/(?:nạp|nap)\s*(?:tiền|ví|khoản)?\s*(\d{1,3}(?:[.,]\d{3})+|\d{4,9})\s*(?:đ|đồng|vnd)?/i);
    if (rawNumberMatch) {
      const cleanNum = rawNumberMatch[1].replace(/[.,]/g, '');
      return parseInt(cleanNum, 10);
    }

    return undefined;
  }

  /**
   * Phát hiện các ý định hành động cụ thể (Action Intent Detection)
   */
  detectAction(lower: string): UserActionType | null {
    // 1. Kiểm tra / Tra cứu số dư ví
    if (
      lower.includes('kiểm tra số dư') ||
      lower.includes('kiem tra so du') ||
      lower.includes('tra cứu số dư') ||
      lower.includes('tra cuu so du') ||
      lower.includes('số dư của tôi') ||
      lower.includes('so du cua toi') ||
      lower.includes('số dư tài khoản') ||
      lower.includes('so du tai khoan') ||
      lower.includes('ví của tôi') ||
      lower.includes('vi cua toi') ||
      lower.includes('ví tiền của tôi') ||
      lower.includes('vi tien cua toi') ||
      lower.includes('xem số dư') ||
      lower.includes('xem so du') ||
      lower.includes('xem ví') ||
      lower.includes('xem vi') ||
      lower.includes('tôi còn bao nhiêu tiền') ||
      lower.includes('toi con bao nhieu tien') ||
      lower.includes('tài khoản còn bao nhiêu') ||
      lower.includes('tai khoan con bao nhieu') ||
      lower.includes('số dư ví') ||
      lower.includes('so du vi') ||
      lower.includes('kiểm tra ví') ||
      lower.includes('kiem tra vi') ||
      lower.includes('tra cứu ví') ||
      lower.includes('tra cuu vi') ||
      lower.includes('check số dư') ||
      lower.includes('check ví') ||
      ((lower.includes('số dư') || lower.includes('so du')) &&
        (lower.includes('nạp') || lower.includes('nap') || lower.includes('ví') || lower.includes('vi') || lower.includes('tài khoản') || lower.includes('tai khoan')))
    ) {
      return 'WALLET_BALANCE';
    }

    // 2. Nạp tiền ví (Nạp 50k, tôi muốn nạp 50k, nạp 100k vào ví, nạp tiền, nạp ví, cách nạp, nạp qua payos/vietqr...)
    const isDepositIntent =
      lower.includes('nạp tiền') ||
      lower.includes('nap tien') ||
      lower.includes('nạp ví') ||
      lower.includes('nap vi') ||
      lower.includes('nạp vào ví') ||
      lower.includes('nap vao vi') ||
      lower.includes('nạp vô ví') ||
      lower.includes('nap vo vi') ||
      lower.includes('muốn nạp') ||
      lower.includes('muon nap') ||
      lower.includes('cần nạp') ||
      lower.includes('can nap') ||
      lower.includes('cách nạp') ||
      lower.includes('cach nap') ||
      lower.includes('hướng dẫn nạp') ||
      lower.includes('huong dan nap') ||
      lower.includes('nạp thêm') ||
      lower.includes('nap them') ||
      lower.includes('nạp payos') ||
      lower.includes('nạp vietqr') ||
      /(?:nạp|nap)\s*(?:\d+|tiền|tien|ví|vi|[kKmMđĐ])/i.test(lower) ||
      /(?:nạp|nap)\s+(?:\d+|nửa|một|hai|ba|bốn|năm)\s*(?:k|nghìn|ngàn|tr|triệu|củ|m|đồng|đ)/i.test(lower);

    const hasNoMoneyNegative =
      lower.includes('hết tiền') ||
      lower.includes('het tien') ||
      lower.includes('không có tiền') ||
      lower.includes('khong co tien') ||
      lower.includes('tiền đâu') ||
      lower.includes('cháy túi');

    if (
      isDepositIntent &&
      !hasNoMoneyNegative &&
      !lower.includes('cọc') &&
      !lower.includes('đặt cọc') &&
      !lower.includes('hoàn cọc')
    ) {
      return 'WALLET_DEPOSIT';
    }

    // 3. Đặt lịch hẹn xem phòng (Function Calling Tool: BOOK_APPOINTMENT) - Ưu tiên cao hơn VIEW_APPOINTMENTS
    if (
      lower.includes('đặt lịch') ||
      lower.includes('dat lich') ||
      lower.includes('book lịch') ||
      lower.includes('book lich') ||
      lower.includes('hẹn xem phòng') ||
      lower.includes('hen xem phong') ||
      lower.includes('hẹn chủ trọ') ||
      lower.includes('hen chu tro') ||
      lower.includes('hẹn gặp') ||
      lower.includes('muốn xem phòng') ||
      lower.includes('muon xem phong') ||
      lower.includes('lên lịch xem') ||
      lower.includes('len lich xem') ||
      (lower.includes('lịch hẹn') &&
        (lower.includes('cho phòng') ||
          lower.includes('lúc') ||
          lower.includes('ngày') ||
          lower.includes('h') ||
          lower.includes('giờ') ||
          lower.includes('sáng') ||
          lower.includes('chiều')))
    ) {
      return 'BOOK_APPOINTMENT';
    }

    // 4. Xem danh sách lịch hẹn (VIEW_APPOINTMENTS)
    if (
      lower.includes('lịch hẹn của tôi') ||
      lower.includes('lich hen cua toi') ||
      lower.includes('xem lịch hẹn') ||
      lower.includes('xem lich hen') ||
      lower.includes('danh sách lịch hẹn') ||
      lower.includes('danh sach lich hen') ||
      lower.includes('lịch xem phòng') ||
      lower.includes('lich xem phong') ||
      lower.includes('lịch hẹn') ||
      lower.includes('lich hen')
    ) {
      return 'VIEW_APPOINTMENTS';
    }

    // 5. Đăng tin mới (CREATE_LISTING)
    if (
      lower.includes('đăng tin') ||
      lower.includes('dang tin') ||
      lower.includes('tạo tin') ||
      lower.includes('tao tin') ||
      lower.includes('muốn cho thuê') ||
      lower.includes('muon cho thue') ||
      lower.includes('có phòng muốn cho thuê') ||
      lower.includes('đăng phòng') ||
      lower.includes('dang phong') ||
      lower.includes('hướng dẫn đăng bài') ||
      lower.includes('tạo bài đăng') ||
      lower.includes('đăng bài cho thuê')
    ) {
      return 'CREATE_LISTING';
    }

    // 6. Gói VIP & Đẩy tin (VIP_PACKAGE)
    if (
      lower.includes('gói vip') ||
      lower.includes('goi vip') ||
      lower.includes('bảng giá vip') ||
      lower.includes('bang gia vip') ||
      lower.includes('vip kim cương') ||
      lower.includes('vip vàng') ||
      lower.includes('vip bạc') ||
      lower.includes('mua vip') ||
      lower.includes('nâng cấp vip') ||
      lower.includes('đẩy tin') ||
      lower.includes('day tin') ||
      lower.includes('đẩy bài') ||
      lower.includes('lên top') ||
      lower.includes('chi phí đăng tin') ||
      lower.includes('phí đăng tin') ||
      lower.includes('gói dịch vụ') ||
      lower.includes('gói hội viên')
    ) {
      return 'VIP_PACKAGE';
    }

    // 7. Quản lý hóa đơn & chốt điện nước & nhắc nợ Zalo (INVOICE_MANAGEMENT)
    if (
      lower.includes('chốt điện nước') ||
      lower.includes('chot dien nuoc') ||
      lower.includes('lập hóa đơn') ||
      lower.includes('lap hoa don') ||
      lower.includes('quản lý hóa đơn') ||
      lower.includes('quan ly hoa don') ||
      lower.includes('nhắc nợ') ||
      lower.includes('nhac no') ||
      lower.includes('nhắc nợ zalo') ||
      lower.includes('zalo zns') ||
      lower.includes('gạch nợ vietqr') ||
      lower.includes('tính tiền điện nước')
    ) {
      return 'INVOICE_MANAGEMENT';
    }

    // 8. Bản đồ định vị GPS (NEAR_ME_MAP)
    if (
      (lower.includes('gần tôi') ||
        lower.includes('gan toi') ||
        lower.includes('quanh tôi') ||
        lower.includes('quanh toi') ||
        lower.includes('gần vị trí của tôi') ||
        lower.includes('gan vi tri cua toi') ||
        lower.includes('gần chỗ tôi') ||
        lower.includes('gan cho toi') ||
        lower.includes('vị trí của tôi') ||
        lower.includes('vi tri cua toi') ||
        lower.includes('quanh đây') ||
        lower.includes('gần đây')) &&
      !lower.includes('quận') &&
      !lower.includes('huyện') &&
      !lower.includes('tỉnh')
    ) {
      return 'NEAR_ME_MAP';
    }

    return null;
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

    // 1.5. Chitchat, Than thở hết tiền, nghèo, tâm sự cảm xúc (Emotion & Small Talk Guardrail)
    const isMoneyTrouble =
      lower.includes('hết tiền') ||
      lower.includes('het tien') ||
      lower.includes('cho tôi tiền') ||
      lower.includes('cho toi tien') ||
      lower.includes('cho em tiền') ||
      lower.includes('cho xin tiền') ||
      lower.includes('nghèo quá') ||
      lower.includes('ngheo qua') ||
      lower.includes('không có tiền') ||
      lower.includes('khong co tien') ||
      lower.includes('tiền đâu mà') ||
      lower.includes('cháy túi') ||
      lower.includes('viêm màng túi') ||
      lower.includes('hết sạch tiền') ||
      lower.includes('không đủ tiền');

    const isEmotional =
      lower.includes('buồn quá') ||
      lower.includes('chán quá') ||
      lower.includes('mệt mỏi') ||
      lower.includes('áp lực') ||
      lower.includes('nản quá') ||
      lower.includes('chán đời') ||
      lower.includes('tâm sự đi') ||
      lower.includes('kể chuyện cười');

    const isBotIdentity =
      lower.includes('bạn là ai') ||
      lower.includes('ban la ai') ||
      lower.includes('bạn tên gì') ||
      lower.includes('ai tạo ra bạn') ||
      lower.includes('mấy tuổi');

    const hasExplicitRoomFinding =
      lower.includes('tìm phòng') ||
      lower.includes('thuê phòng') ||
      lower.includes('có phòng') ||
      lower.includes('ở ghép') ||
      Boolean(this.extractUniversity(text)) ||
      Boolean(this.extractDistrict(text));

    if ((isMoneyTrouble || isEmotional || isBotIdentity) && !hasExplicitRoomFinding) {
      return QueryIntent.CHITCHAT_EMOTION;
    }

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
      (/(?:nạp|nap)\s*(?:\d+|tiền|tien|ví|vi|[kKmMđĐ])/i.test(lower) ||
        lower.includes('nạp tiền') ||
        lower.includes('muốn nạp') ||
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

    // 5. Tham chiếu phòng cụ thể vừa gợi ý (Co-reference Resolution: "phòng đầu có ban công không", "chủ nhà phòng 2 tên gì", "đặt lịch phòng đó"...)
    const targetRoomIdx = this.extractTargetRoomIndex(text);
    if (
      targetRoomIdx !== undefined &&
      (lower.includes('có ') ||
        lower.includes('giá ') ||
        lower.includes('chủ ') ||
        lower.includes('liên hệ') ||
        lower.includes('xem') ||
        lower.includes('đặt lịch') ||
        lower.includes('sđt') ||
        lower.includes('điện thoại') ||
        lower.includes('nội thất') ||
        lower.includes('máy lạnh') ||
        lower.includes('ban công') ||
        lower.includes('thú cưng') ||
        lower.includes('mèo') ||
        lower.includes('gác') ||
        lower.includes('cách') ||
        lower.includes('rẻ nhất') ||
        lower.includes('chi tiết'))
    ) {
      return QueryIntent.ROOM_REFERENCE;
    }

    // 6. Dự toán chi phí sinh hoạt hàng tháng khi thuê trọ (Living Cost Advisor)
    if (
      lower.includes('chi phí hàng tháng') ||
      lower.includes('tổng chi phí') ||
      lower.includes('hết bao nhiêu tiền') ||
      lower.includes('mỗi tháng hết bao nhiêu') ||
      lower.includes('tháng hết bao nhiêu') ||
      lower.includes('tốn bao nhiêu tiền') ||
      lower.includes('dự toán chi phí') ||
      lower.includes('tiền điện nước tính sao') ||
      lower.includes('chi phí sinh hoạt') ||
      (lower.includes('chi phí') && (lower.includes('thuê trọ') || lower.includes('thuê phòng') || lower.includes('ở trọ')))
    ) {
      return QueryIntent.COST_ESTIMATION;
    }

    return QueryIntent.SEARCH_LISTINGS;
  }

  /**
   * Trích xuất chỉ số phòng mà người dùng đang tham chiếu từ tin nhắn trước (Co-reference: "phòng 1", "phòng thứ 2", "phòng đó"...)
   */
  extractTargetRoomIndex(text: string): number | undefined {
    const lower = text.toLowerCase();
    if (
      /(?:phòng|căn|tin)\s*(?:1|thứ\s*nhất|thứ\s*1|đầu\s*tiên|đầu|một)\b/i.test(lower) ||
      /(?:phòng|căn)\s*(?:đầu|số\s*1)\b/i.test(lower)
    ) {
      return 0;
    }
    if (
      /(?:phòng|căn|tin)\s*(?:2|thứ\s*hai|thứ\s*2|số\s*2|hai)\b/i.test(lower)
    ) {
      return 1;
    }
    if (
      /(?:phòng|căn|tin)\s*(?:3|thứ\s*ba|thứ\s*3|số\s*3|ba)\b/i.test(lower)
    ) {
      return 2;
    }
    if (
      lower.includes('phòng đó') ||
      lower.includes('phòng này') ||
      lower.includes('căn đó') ||
      lower.includes('căn này') ||
      lower.includes('phòng trọ này') ||
      lower.includes('phòng trọ đó') ||
      lower.includes('chủ nhà phòng này') ||
      lower.includes('chủ nhà phòng đó')
    ) {
      return 0;
    }
    return undefined;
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
   * 2. Trích xuất Tỉnh/Thành phố từ câu truy vấn (Hỗ trợ khớp chính xác & Fuzzy Typo Tolerance: 'bắc nin', 'bac linh'...)
   */
  extractProvince(text: string): ProvinceEntity | null {
    if (!text) return null;
    const lower = text.toLowerCase().trim();

    // Pass 1: Khớp chính xác theo boundary từ khóa (Siêu tốc < 0.1ms)
    for (const p of VIETNAM_PROVINCES) {
      if (p.keywords.some((k) => this.matchKeywordWithBoundary(lower, k))) {
        return p;
      }
    }

    // Pass 2: Fuzzy Matching cho các lỗi gõ thiếu ký tự / gõ sai telex (ví dụ: 'bắc nin', 'bac linh', 'ha loi')
    // Đảm bảo nghiêm ngặt: Tuyệt đối không cho phép ghép từ dừng (tôi, cho, phòng, trọ) thành tỉnh thành
    const cleanTokens = lower
      .replace(/[.,!?;:'"()[\]{}]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);

    const candidates: string[] = [];
    for (let len = 2; len <= 3; len++) {
      for (let i = 0; i <= cleanTokens.length - len; i++) {
        candidates.push(cleanTokens.slice(i, i + len).join(' '));
      }
    }

    for (const cand of candidates) {
      for (const p of VIETNAM_PROVINCES) {
        // CHỈ fuzzy matching với tên tỉnh thành chính thức (canonical province name),
        // TUYỆT ĐỐI KHÔNG fuzzy match với các địa danh thị xã/huyện phụ (như 'phủ lý', 'từ sơn'...)
        // vì độ dài ngắn dễ trùng âm / nhầm lẫn với tên đường phố hoặc quận huyện (vd: 'phú lê' -> 'phủ lý')
        const provinceNamesToMatch = [p.name.toLowerCase()];
        const noDiacriticName = this.removeDiacritics(p.name.toLowerCase());
        if (noDiacriticName !== p.name.toLowerCase()) {
          provinceNamesToMatch.push(noDiacriticName);
        }

        for (const kw of provinceNamesToMatch) {
          if (kw.length < 4) continue;
          if (this.isFuzzyTokenMatch(cand, kw)) {
            return p;
          }
        }
      }
    }

    return null;
  }

  /**
   * Danh sách từ dừng và từ vựng thông dụng trong bất động sản & ngữ pháp
   * Tuyệt đối không dùng làm ứng viên so sánh sai chính tả cho tỉnh thành
   */
  private static readonly PROVINCE_STOP_WORDS = new Set([
    'tôi', 'toi', 'tao', 'minh', 'mình', 'bạn', 'ban', 'em', 'anh', 'chi', 'chị',
    'cho', 'giúp', 'giup', 'can', 'cần', 'muon', 'muốn', 'tim', 'tìm', 'thue', 'thuê',
    'xem', 'de', 'đề', 'xuat', 'xuất', 'tot', 'tốt', 'nhat', 'nhất', 'di', 'đi',
    'gia', 'giá', 'phong', 'phòng', 'tro', 'trọ', 'nha', 'nhà', 'sinh', 'nam', 'nu', 'nữ',
    'ko', 'khong', 'không', 'quan', 'trong', 'trọng', 'nào', 'nao', 'gì', 'gi',
    'được', 'duoc', 'xin', 'chào', 'chao', 'alo', 'với', 'voi', 'ở', 'tại', 'gần',
  ]);

  /**
   * Khớp fuzzy từng từ trong cụm (Token-by-Token Fuzzy Matching)
   * Chống hoàn toàn lỗi sai nhầm "tôi phòng" -> "Hải Phòng", "nam sinh" -> "Nam Định"
   */
  private isFuzzyTokenMatch(cand: string, kw: string): boolean {
    const cTokens = cand.split(/\s+/).filter(Boolean);
    const kTokens = kw.split(/\s+/).filter(Boolean);
    if (cTokens.length !== kTokens.length) return false;

    let totalEdits = 0;
    for (let i = 0; i < cTokens.length; i++) {
      const c = cTokens[i];
      const k = kTokens[i];
      if (c === k) continue;

      // Không cho phép từ dừng trở thành từ bị gõ sai
      if (SemanticQueryParser.PROVINCE_STOP_WORDS.has(c)) return false;
      if (Math.abs(c.length - k.length) > 1) return false;

      // Ký tự đầu phải tương đồng (hoặc cặp dễ nhầm lẫn L/N, C/K trong tiếng Việt)
      const c0 = c[0];
      const k0 = k[0];
      const allowedInitial =
        c0 === k0 ||
        ((c0 === 'l' || c0 === 'n') && (k0 === 'l' || k0 === 'n')) ||
        ((c0 === 'c' || c0 === 'k') && (k0 === 'c' || k0 === 'k'));

      if (!allowedInitial) return false;

      const d = this.levenshteinDistance(c, k);
      if (d > 1) return false;
      totalEdits += d;
    }
    return totalEdits > 0 && totalEdits <= 2;
  }

  /**
   * Chuẩn hóa bỏ dấu tiếng Việt
   */
  private removeDiacritics(str: string): string {
    return str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D');
  }

  /**
   * Tính khoảng cách Levenshtein giữa hai chuỗi phục vụ sửa lỗi gõ phím
   */
  private levenshteinDistance(a: string, b: string): number {
    const matrix: number[][] = [];
    for (let i = 0; i <= b.length; i++) matrix[i] = [i];
    for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        if (b.charAt(i - 1) === a.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1,
          );
        }
      }
    }
    return matrix[b.length][a.length];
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

    // Kiểm tra yêu cầu sắp xếp giá rẻ nhất
    const isCheapestFirst =
      lower.includes('rẻ nhất') ||
      lower.includes('re nhat') ||
      lower.includes('rẻ hơn') ||
      lower.includes('thấp nhất') ||
      lower.includes('thap nhat') ||
      lower.includes('giá mềm') ||
      lower.includes('gia mem') ||
      lower.includes('hạt dẻ') ||
      lower.includes('hat de');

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
        isCheapestFirst,
      };
    }

    // Dạng 2: "dưới 4 triệu" / "duoi 4tr" / "< 4 triệu" / "đổ lại 3 triệu" / "tối đa 4tr" / "quay đầu 3tr"
    const underMatch = normalized.match(
      /(?:dưới|duoi|<|tối đa|toi da|đổ lại|do lai|quay đầu|quay dau)\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr)/i,
    );
    if (underMatch) {
      const val = parseFloat(underMatch[1].replace(',', '.'));
      return { maxPrice: Math.round(val * 1_000_000), isCheapestFirst };
    }

    // Dạng 3: "tầm 3 triệu" / "khoảng 3 triệu" / "tầm 2tr"
    const approxMatch = normalized.match(
      /(?:tầm|tam|khoảng|khoang|cỡ|co)\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr)/i,
    );
    if (approxMatch) {
      const val = parseFloat(approxMatch[1].replace(',', '.'));
      return { maxPrice: Math.round(val * 1_000_000), isCheapestFirst };
    }

    // Dạng 4: "trên 5 triệu" / "tối thiểu 3tr" / "> 3 triệu" / "từ 3 triệu"
    const overMatch = normalized.match(
      /(?:trên|tren|>|tối thiểu|toi thieu|từ|tu)\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr)/i,
    );
    if (overMatch) {
      const val = parseFloat(overMatch[1].replace(',', '.'));
      return { minPrice: Math.round(val * 1_000_000), isCheapestFirst };
    }

    // Dạng 5: Số triệu đứng độc lập kèm từ khóa giá: "giá 3 triệu", "giá 2.5tr", "phòng 3 củ"
    const simpleMatch = normalized.match(
      /(?:giá|gia|tầm|tam)?\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr)(?=[^a-zA-Z0-9à-ỹÀ-Ỹ]|$)/i,
    );
    if (simpleMatch) {
      const val = parseFloat(simpleMatch[1].replace(',', '.'));
      return { maxPrice: Math.round(val * 1_000_000), isCheapestFirst };
    }

    return { isCheapestFirst };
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
    if (
      (lower.includes('đầy đủ nội thất') ||
        lower.includes('day du noi that') ||
        lower.includes('full nội thất') ||
        lower.includes('full noi that') ||
        lower.includes('nội thất đầy đủ') ||
        lower.includes('noi that day du') ||
        lower.includes('full đồ') ||
        lower.includes('full do')) &&
      !isNegated('nội thất')
    ) {
      features.push('full nội thất');
    }
    if (
      (lower.includes('cửa sổ') ||
        lower.includes('cua so') ||
        lower.includes('cửa sổ lớn') ||
        lower.includes('view thoáng') ||
        lower.includes('thoáng mát') ||
        lower.includes('thoáng đãng')) &&
      !isNegated('cửa sổ')
    ) {
      features.push('cửa sổ');
    }
    if (
      (lower.includes('bếp riêng') ||
        lower.includes('bep rieng') ||
        lower.includes('nấu ăn') ||
        lower.includes('nau an') ||
        lower.includes('cho nấu ăn')) &&
      !isNegated('bếp') &&
      !isNegated('nấu ăn')
    ) {
      features.push('bếp riêng');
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
      (lower.includes('video') ||
        lower.includes('clip') ||
        lower.includes('quay video') ||
        lower.includes('video tour')) &&
      !isNegated('video')
    ) {
      features.push('video');
    }
    if (
      (lower.includes('thú cưng') ||
        lower.includes('thu cung') ||
        lower.includes('nuôi mèo') ||
        lower.includes('nuoi meo') ||
        lower.includes('nuôi chó') ||
        lower.includes('nuoi cho') ||
        lower.includes('cho nuôi') ||
        lower.includes('pet')) &&
      !isNegated('thú cưng') &&
      !isNegated('pet')
    ) {
      features.push('thú cưng');
    }
    if (
      (lower.includes('vân tay') || lower.includes('van tay') || lower.includes('khóa điện tử') || lower.includes('khoa dien tu')) &&
      !isNegated('vân tay')
    ) {
      features.push('khóa vân tay');
    }
    if (
      (lower.includes('an ninh') || lower.includes('bảo vệ') || lower.includes('bao ve') || lower.includes('camera')) &&
      !isNegated('an ninh')
    ) {
      features.push('an ninh');
    }
    if (
      (lower.includes('nóng lạnh') || lower.includes('nước nóng') || lower.includes('nuoc nong') || lower.includes('bình nóng lạnh')) &&
      !isNegated('nóng lạnh')
    ) {
      features.push('nước nóng');
    }
    if (
      (lower.includes('ô tô') || lower.includes('o to') || lower.includes('xe hơi') || lower.includes('xe hoi')) &&
      !isNegated('ô tô') &&
      !isNegated('xe hơi')
    ) {
      features.push('ô tô');
    }
    if (
      lower.includes('không chung chủ') ||
      lower.includes('k chung chủ') ||
      lower.includes('ko chung chu') ||
      lower.includes('tự do giờ giấc') ||
      lower.includes('giờ giấc tự do') ||
      lower.includes('giờ tự do')
    ) {
      features.push('giờ giấc tự do');
    }

    return features;
  }
}
