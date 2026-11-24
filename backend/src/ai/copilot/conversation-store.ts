import { Injectable } from '@nestjs/common';
import { ConversationState } from './copilot.types';

export const CONVERSATION_TTL_MS = 30 * 60_000;
export const MAX_CONVERSATIONS = 2_000;

/**
 * Ngữ cảnh của từng cuộc trò chuyện (điều kiện đang lọc và các phòng vừa gợi ý), giữ trên máy chủ để
 * câu "rẻ hơn nữa" hay "so sánh phòng 1 và 2" có nghĩa. Dữ liệu chỉ là bộ lọc tìm phòng, không chứa
 * thông tin cá nhân, tự hết hạn sau 30 phút không dùng.
 *
 * Lưu trong bộ nhớ là đủ cho một máy chủ; khi chạy nhiều máy chủ cần chuyển sang kho dùng chung.
 */
@Injectable()
export class ConversationStore {
  private readonly sessions = new Map<string, ConversationState>();

  get(sessionId: string | undefined, now: number = Date.now()): ConversationState | undefined {
    if (!sessionId) return undefined;
    const state = this.sessions.get(sessionId);
    if (!state) return undefined;
    if (now - state.updatedAt > CONVERSATION_TTL_MS) {
      this.sessions.delete(sessionId);
      return undefined;
    }
    return state;
  }

  set(sessionId: string, state: Omit<ConversationState, 'updatedAt'>, now: number = Date.now()): void {
    // Map giữ thứ tự chèn: xóa rồi chèn lại để phiên vừa dùng nằm cuối, phiên cũ nhất nằm đầu
    this.sessions.delete(sessionId);
    this.sessions.set(sessionId, { ...state, updatedAt: now });
    while (this.sessions.size > MAX_CONVERSATIONS) {
      const oldest = this.sessions.keys().next().value;
      if (oldest === undefined) break;
      this.sessions.delete(oldest);
    }
  }

  clear(sessionId: string): void {
    this.sessions.delete(sessionId);
  }
}
