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
  @IsString()
  sessionId?: string;

  @IsOptional()
  @IsArray()
  history?: ChatMessageItem[];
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
  quickReplies?: string[];
  sessionId?: string;
  action?: {
    type: string;
    payload: any;
  };
}
