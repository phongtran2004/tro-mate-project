import { IsArray, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class ChatMessageItem {
  @IsString()
  role: 'user' | 'assistant';

  @IsString()
  content: string;

  @IsOptional()
  meta?: any;
}

export class CopilotChatDto {
  @IsString()
  @IsNotEmpty({ message: 'Tin nhắn không được để trống' })
  message: string;

  @IsOptional()
  latitude?: number;

  @IsOptional()
  longitude?: number;

  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsOptional()
  @IsArray()
  history?: ChatMessageItem[];
}

export interface ChatActionItem {
  label: string;
  actionType: 'NAVIGATE' | 'OPEN_GPS' | 'LOGIN' | 'REGISTER' | 'DEPOSIT' | 'BOOK_APPOINTMENT' | 'OPEN_MODAL';
  url?: string;
  icon?: string;
  metadata?: Record<string, any>;
}

export interface CopilotChatResponse {
  message: string;
  suggestedListings?: Array<{
    id: string;
    title: string;
    rentalPrice: number;
    area?: number;
    address: string;
    imageUrl?: string | null;
    vipTier: string;
  }>;
  totalMatches?: number;
  viewAllUrl?: string;
  actions?: ChatActionItem[];
  quickReplies?: string[];
  sessionId?: string;
}
