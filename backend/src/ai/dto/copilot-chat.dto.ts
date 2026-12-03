import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ChatMessageItem {
  @IsIn(['user', 'assistant'])
  role: 'user' | 'assistant';

  @IsString()
  @MaxLength(4000)
  content: string;

  @IsOptional()
  meta?: any;
}

export class CopilotChatDto {
  @IsString()
  @IsNotEmpty({ message: 'Tin nhắn không được để trống' })
  @MaxLength(1000, { message: 'Tin nhắn quá dài (tối đa 1000 ký tự)' })
  message: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  sessionId?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ChatMessageItem)
  history?: ChatMessageItem[];
}

export interface ChatActionItem {
  label: string;
  actionType:
    | 'NAVIGATE'
    | 'OPEN_GPS'
    | 'LOGIN'
    | 'REGISTER'
    | 'DEPOSIT'
    | 'BOOK_APPOINTMENT'
    | 'OPEN_MODAL'
    /** Trợ lý đã soạn sẵn một việc; việc chỉ được thực hiện khi người dùng bấm xác nhận. */
    | 'CONFIRM_APPOINTMENT'
    | 'CANCEL_APPOINTMENT';
  url?: string;
  icon?: string;
  metadata?: Record<string, any>;
}

export interface SuggestedListingCard {
  id: string;
  title: string;
  rentalPrice: number;
  area?: number;
  address: string;
  imageUrl?: string | null;
  vipTier: string;
  isVerified?: boolean;
  /** Khoảng cách tới mốc người dùng nêu (km), nếu có. */
  distanceKm?: number;
  /** Với phòng gần đúng: điều kiện duy nhất mà phòng không đạt. */
  matchNote?: string;
  /** Khoảng cách từ vị trí hiện tại của người dùng (km), khi có toạ độ. */
  distanceFromUserKm?: number;
  /** Cảnh báo hiển thị ngay dưới thẻ phòng, ví dụ phòng cách xa vị trí hiện tại. */
  warnings?: string[];
  /** So với mặt bằng giá/m² của các phòng tương tự: CHEAP rẻ hơn, FAIR ngang, PRICEY cao hơn (ngưỡng ±10%). */
  marketVerdict?: 'CHEAP' | 'FAIR' | 'PRICEY';
  /** Chênh lệch so với giá kỳ vọng theo mặt bằng, tính bằng phần trăm (âm là rẻ hơn). */
  marketDeltaPct?: number;
  /** Câu giải thích đầy đủ, ví dụ "Rẻ hơn 12% so với mặt bằng studio ở Quận Gò Vấp (giá/m² 128k so với 145k, 9 tin)". */
  marketNote?: string;
}

export interface AnswerConfidence {
  /** 0..1 */
  score: number;
  label: 'Cao' | 'Trung bình' | 'Thấp';
  /** Vì sao có mức tin cậy này, nói bằng lời thường. */
  reason: string;
}

/** Một bước trợ lý đã tự thực hiện khi xử lý yêu cầu nhiều bước (xem copilot/agent). */
export interface AgentStep {
  /** Số thứ tự bước, từ 1. */
  step: number;
  /** Tên công cụ trong danh mục, ví dụ "search_rooms". */
  tool: string;
  /** Tên bước hiển thị cho người dùng, ví dụ "Tìm phòng". */
  label: string;
  /** Khóa biểu tượng để giao diện chọn icon. */
  icon: string;
  /** Tóm tắt tham số đã dùng, một dòng. */
  args: string;
  /** ok: xong; warning: xong nhưng có điều cần lưu ý; skipped: bỏ qua; error: không thực hiện được. */
  status: 'ok' | 'warning' | 'skipped' | 'error';
  /** Kết quả của bước, một dòng. */
  summary: string;
}

export interface CopilotChatResponse {
  message: string;
  suggestedListings?: SuggestedListingCard[];
  /** Số phòng khớp ĐỦ mọi điều kiện (không tính phòng gần đúng). */
  totalMatches?: number;
  viewAllUrl?: string;
  actions?: ChatActionItem[];
  quickReplies?: string[];
  sessionId?: string;
  /** Các điều kiện trợ lý đang áp dụng, để giao diện hiển thị cho người dùng kiểm tra. */
  appliedFilters?: string[];
  /** EXACT: có phòng khớp đủ. PARTIAL: chỉ có phòng gần đúng. NONE: không có phòng nào. */
  matchLevel?: 'EXACT' | 'PARTIAL' | 'NONE';
  /** Câu hỏi được hiểu bằng mô hình AI (LLM) hay bằng bộ luật dự phòng (RULES). Phục vụ đo lường. */
  understoodBy?: 'LLM' | 'RULES';
  /** Mức độ tin cậy của câu trả lời, tính bằng quy tắc minh bạch (xem copilot/confidence.ts). */
  confidence?: AnswerConfidence;
  /** Các bước trợ lý đã tự gọi công cụ để hoàn thành yêu cầu nhiều bước, theo đúng thứ tự thực hiện. */
  agentTrace?: AgentStep[];
}
