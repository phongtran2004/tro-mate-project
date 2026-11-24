import { Injectable } from '@nestjs/common';
import { CopilotCaller, CopilotOrchestrator } from '../copilot/copilot-orchestrator.service';
import { CopilotChatDto, CopilotChatResponse } from '../dto/copilot-chat.dto';

/**
 * Cổng vào của trợ lý AI cho các module khác. Toàn bộ xử lý nằm trong thư mục `copilot/`:
 *
 *   understanding  -> hiểu câu hỏi (AI tách điều kiện, luật đối chiếu và dự phòng)
 *   listing-matcher -> so khớp tin đăng thật, báo rõ phòng khớp đủ / gần đúng
 *   answer-composer -> soạn câu trả lời từ đúng danh sách phòng hiển thị
 *   knowledge-base  -> nguồn duy nhất cho câu hỏi hướng dẫn và kinh nghiệm
 */
@Injectable()
export class AiCopilotService {
  constructor(private readonly orchestrator: CopilotOrchestrator) {}

  chat(dto: CopilotChatDto, caller: CopilotCaller = {}): Promise<CopilotChatResponse> {
    return this.orchestrator.chat(dto, caller);
  }
}
