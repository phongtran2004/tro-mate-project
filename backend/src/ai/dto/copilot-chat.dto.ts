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
}
