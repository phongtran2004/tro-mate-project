/**
 * Phân tích câu trả lời dạng Markdown rút gọn của Trợ lý AI thành cấu trúc để hiển thị.
 * Hỗ trợ đúng những gì mô hình thường sinh ra: tiêu đề (#, ##, ###), gạch đầu dòng (*, -, •),
 * danh sách đánh số, **đậm**, *nghiêng* và [liên kết](url). Văn bản được giữ nguyên dạng chuỗi,
 * không bao giờ chuyển thành HTML, nên nội dung do AI sinh ra không thể chèn mã vào trang.
 */

export type AiInlineToken =
  | { type: "text"; text: string }
  | { type: "bold"; text: string }
  | { type: "link"; text: string; href: string };

export type AiMessageLine =
  | { kind: "blank" }
  | { kind: "heading"; tokens: AiInlineToken[] }
  | { kind: "bullet"; tokens: AiInlineToken[] }
  | { kind: "numbered"; marker: string; tokens: AiInlineToken[] }
  | { kind: "text"; tokens: AiInlineToken[] };

const INLINE_PATTERN = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+?)\*\*|\*([^*\s][^*]*?)\*/g;

/** Chỉ cho phép liên kết nội bộ hoặc http(s); các dạng khác (javascript:, data:) bị bỏ thành văn bản. */
function isSafeHref(href: string): boolean {
  return href.startsWith("/") || /^https?:\/\//i.test(href);
}

export function parseAiInline(text: string): AiInlineToken[] {
  const tokens: AiInlineToken[] = [];
  let lastIndex = 0;
  const pushText = (value: string) => {
    // dấu sao lẻ còn sót lại (mô hình mở đậm mà không đóng) không mang nghĩa: bỏ đi
    const clean = value.replace(/\*\*/g, "");
    if (!clean) return;
    const last = tokens[tokens.length - 1];
    if (last && last.type === "text") last.text += clean;
    else tokens.push({ type: "text", text: clean });
  };

  for (const match of text.matchAll(INLINE_PATTERN)) {
    const index = match.index ?? 0;
    if (index > lastIndex) pushText(text.slice(lastIndex, index));
    if (match[1] !== undefined && match[2] !== undefined) {
      if (isSafeHref(match[2])) tokens.push({ type: "link", text: match[1], href: match[2] });
      else pushText(match[1]);
    } else if (match[3] !== undefined) {
      tokens.push({ type: "bold", text: match[3] });
    } else if (match[4] !== undefined) {
      pushText(match[4]); // *nghiêng* hiển thị như chữ thường
    }
    lastIndex = index + match[0].length;
  }
  if (lastIndex < text.length) pushText(text.slice(lastIndex));
  return tokens;
}

export function parseAiMessage(content: string): AiMessageLine[] {
  return content.split("\n").map((rawLine): AiMessageLine => {
    const line = rawLine.trim();
    if (!line) return { kind: "blank" };

    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (heading) return { kind: "heading", tokens: parseAiInline(heading[1]) };

    // "* nội dung", "- nội dung", "• nội dung" (ký hiệu đầu dòng phải có khoảng trắng theo sau)
    const bullet = /^[*\-•]\s+(.*)$/.exec(line);
    if (bullet) return { kind: "bullet", tokens: parseAiInline(bullet[1]) };

    const numbered = /^(\d{1,2}[.)])\s+(.*)$/.exec(line);
    if (numbered) {
      return { kind: "numbered", marker: numbered[1], tokens: parseAiInline(numbered[2]) };
    }

    return { kind: "text", tokens: parseAiInline(line) };
  });
}
