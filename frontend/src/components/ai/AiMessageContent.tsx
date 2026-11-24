"use client";

import React from "react";
import Link from "next/link";
import { AiInlineToken, parseAiMessage } from "@/lib/aiMessageFormat";

interface AiMessageContentProps {
  content: string;
  /** Gọi khi người dùng bấm một liên kết nội bộ (ví dụ để đóng cửa sổ chat nổi). */
  onInternalLinkClick?: () => void;
}

function renderTokens(
  tokens: AiInlineToken[],
  lineIndex: number,
  onInternalLinkClick?: () => void,
) {
  return tokens.map((token, tokenIndex) => {
    const key = `${lineIndex}-${tokenIndex}`;
    if (token.type === "bold") {
      return (
        <strong key={key} className="font-semibold text-slate-900">
          {token.text}
        </strong>
      );
    }
    if (token.type === "link") {
      const isExternal = token.href.startsWith("http");
      return (
        <Link
          key={key}
          href={token.href}
          onClick={() => {
            if (!isExternal) onInternalLinkClick?.();
          }}
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
          className="text-blue-600 hover:text-blue-800 underline font-semibold transition-colors"
        >
          {token.text}
        </Link>
      );
    }
    return <React.Fragment key={key}>{token.text}</React.Fragment>;
  });
}

/** Hiển thị câu trả lời của Trợ lý AI (dùng chung cho cửa sổ chat nổi và trang Trợ lý AI). */
export function AiMessageContent({ content, onInternalLinkClick }: AiMessageContentProps) {
  return (
    <>
      {parseAiMessage(content).map((line, lineIndex) => {
        if (line.kind === "blank") {
          return <div key={lineIndex} className="min-h-[0.75em]" />;
        }
        const children = renderTokens(line.tokens, lineIndex, onInternalLinkClick);
        if (line.kind === "heading") {
          return (
            <div
              key={lineIndex}
              className="font-bold text-slate-900 text-sm mt-1 mb-1 border-b border-slate-200/60 pb-0.5"
            >
              {children}
            </div>
          );
        }
        if (line.kind === "bullet" || line.kind === "numbered") {
          return (
            <div key={lineIndex} className="flex gap-2 pl-1">
              <span className="shrink-0 text-slate-400 select-none" aria-hidden="true">
                {line.kind === "bullet" ? "•" : line.marker}
              </span>
              <span className="min-w-0">{children}</span>
            </div>
          );
        }
        return (
          <div key={lineIndex} className="min-h-[1.25em]">
            {children}
          </div>
        );
      })}
    </>
  );
}
