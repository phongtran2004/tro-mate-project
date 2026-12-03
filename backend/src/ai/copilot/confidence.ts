import { AnswerConfidence } from '../dto/copilot-chat.dto';
import { CopilotIntent } from './copilot.types';

/**
 * Điểm tin cậy cho từng câu trả lời của trợ lý.
 *
 * Không dùng xác suất do mô hình AI tự báo (mô hình thường tự tin quá mức). Điểm được ghép từ hai thành phần
 * đo được trên chính lượt trả lời:
 *
 *   score = 0,5 × U (hiểu đúng câu hỏi) + 0,5 × G (câu trả lời bám dữ liệu thật)
 *
 * U: các điều kiện có được nhận ra và đối chiếu được với danh mục khu vực / mốc / tiện ích hay không.
 * G: nguồn của câu trả lời: dữ liệu tin đăng khớp đủ > khớp gần đúng > không có phòng; cẩm nang đã kiểm duyệt >
 *    lời tư vấn chung do AI soạn.
 *
 * Mức: Cao (≥ 0,8), Trung bình (≥ 0,6), Thấp (< 0,6). Mức Thấp nghĩa là người dùng nên kiểm tra lại.
 */
export interface ConfidenceInput {
  intent: CopilotIntent;
  /** Số điều kiện tìm kiếm đã nhận ra (khu vực, giá, tiện ích...). */
  appliedCount?: number;
  matchLevel?: 'EXACT' | 'PARTIAL' | 'NONE';
  /** Có cụm địa điểm không nhận ra, phải tìm theo chữ. */
  unknownLocation?: boolean;
  /** Câu trả lời lấy từ cẩm nang soạn sẵn. */
  fromKnowledgeBase?: boolean;
  /** Trợ lý trả lời "chưa có thông tin chính xác" (không có nguồn để trả lời). */
  noAnswer?: boolean;
}

export function confidenceLabel(score: number): AnswerConfidence['label'] {
  return score >= 0.8 ? 'Cao' : score >= 0.6 ? 'Trung bình' : 'Thấp';
}

function result(understanding: number, grounding: number, reason: string): AnswerConfidence {
  const score = Math.round((0.5 * understanding + 0.5 * grounding) * 100) / 100;
  return { score, label: confidenceLabel(score), reason };
}

/**
 * Điểm tin cậy cho một yêu cầu nhiều bước do trợ lý tự gọi công cụ. G là tỉ lệ bước hoàn thành trên dữ liệu thật
 * (bước có lưu ý tính 0,75); U thấp hơn khi có bước không thực hiện được.
 */
export function scoreAgentConfidence(steps: Array<{ status: 'ok' | 'warning' | 'skipped' | 'error' }>): AnswerConfidence {
  const total = Math.max(steps.length, 1);
  const done = steps.filter((s) => s.status === 'ok').length;
  const warned = steps.filter((s) => s.status === 'warning').length;
  const failed = steps.some((s) => s.status === 'error');
  const grounding = (done + 0.75 * warned) / total;
  return result(
    failed ? 0.7 : 0.9,
    grounding,
    failed
      ? `Hoàn thành ${done + warned}/${steps.length} bước; trợ lý dừng ở bước không thực hiện được thay vì đoán.`
      : `Hoàn thành ${done + warned}/${steps.length} bước trên dữ liệu thật; việc đặt lịch chỉ thực hiện khi bạn bấm xác nhận.`,
  );
}

export function scoreConfidence(input: ConfidenceInput): AnswerConfidence {
  switch (input.intent) {
    case 'SEARCH': {
      const applied = input.appliedCount ?? 0;
      const understanding = applied === 0 ? 0.4 : input.unknownLocation ? 0.6 : Math.min(1, 0.75 + 0.08 * applied);
      const grounding = input.matchLevel === 'EXACT' ? 1 : input.matchLevel === 'PARTIAL' ? 0.65 : 0.5;
      const what = applied === 0 ? 'Chưa có điều kiện cụ thể' : `Nhận ra ${applied} điều kiện`;
      const found =
        input.matchLevel === 'EXACT'
          ? 'phòng gợi ý lấy từ tin đăng thật, khớp đủ điều kiện'
          : input.matchLevel === 'PARTIAL'
            ? 'chỉ có phòng gần đúng, mỗi phòng lệch một điều kiện'
            : 'không có phòng phù hợp nên không gợi ý';
      return result(understanding, grounding, `${what}${input.unknownLocation ? ' (có địa điểm chưa nhận ra)' : ''}; ${found}.`);
    }
    case 'COMPARE':
      return result(0.9, 1, 'So sánh trên số liệu thật của các phòng vừa gợi ý.');
    case 'BOOK_VIEWING':
    case 'CANCEL_VIEWING':
      return result(0.9, 1, 'Thao tác chỉ thực hiện sau khi bạn bấm xác nhận.');
    case 'ACCOUNT':
      return result(0.95, 1, 'Đọc trực tiếp từ dữ liệu tài khoản của bạn.');
    case 'GREETING':
      return result(1, 1, 'Lời chào.');
    case 'OUT_OF_SCOPE':
      return result(0.9, 1, 'Câu hỏi ngoài phạm vi thuê trọ nên trợ lý không trả lời phỏng đoán.');
    default:
      if (input.noAnswer) return result(0.5, 0.2, 'Chưa có nguồn thông tin chính xác cho câu hỏi này.');
      if (input.fromKnowledgeBase) return result(0.9, 0.95, 'Trả lời từ cẩm nang thuê trọ đã được kiểm duyệt.');
      return result(0.7, 0.45, 'Tư vấn chung do AI soạn, bạn nên kiểm tra lại với chủ trọ hoặc nguồn chính thức.');
  }
}
