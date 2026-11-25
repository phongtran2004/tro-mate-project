"use client";

import React, { useState } from "react";
import { Loader2, MessageCircleQuestion, Send, ShieldAlert } from "lucide-react";
import { useAskListingMutation, useGetListingAnswersQuery, type ListingAnswer } from "@/store/api/aiApi";

const SAMPLE_QUESTIONS = ["Giá điện nước thế nào?", "Cọc bao nhiêu?", "Có cho nuôi thú cưng không?", "Khi nào vào ở được?"];

const BASIS_NOTE: Record<ListingAnswer["basis"], string> = {
  LISTING_DATA: "Trả lời từ thông tin người đăng đã khai trong tin",
  DESCRIPTION: "Trích nguyên văn từ phần mô tả của tin",
  NOT_STATED: "Tin đăng không nêu thông tin này",
  SAFETY: "Lưu ý an toàn",
  LANDLORD_ANSWER: "Theo câu trả lời của chủ trọ",
};

const formatDate = (value: string) => new Date(value).toLocaleDateString("vi-VN");

interface ListingQuickAskProps {
  listingId: string;
  /** Mở hộp liên hệ chủ trọ khi câu trả lời cần chủ trọ xác nhận. */
  onContact?: () => void;
}

/**
 * Hỏi nhanh về tin đang xem. Máy chủ chỉ trả lời bằng thông tin có trong chính tin đăng; điều gì tin
 * không nêu thì nói rõ là không nêu và mời người xem hỏi chủ trọ.
 */
export function ListingQuickAsk({ listingId, onContact }: ListingQuickAskProps) {
  const [ask, { isLoading }] = useAskListingMutation();
  const { data: landlordAnswers = [] } = useGetListingAnswersQuery(listingId);
  const [question, setQuestion] = useState("");
  const [exchanges, setExchanges] = useState<Array<{ question: string; answer?: ListingAnswer; failed?: boolean }>>([]);

  const submit = async (text: string) => {
    const trimmed = text.trim();
    if (trimmed.length < 2 || isLoading) return;
    setQuestion("");
    try {
      const response = await ask({ listingId, question: trimmed }).unwrap();
      setExchanges((previous) => [...previous, { question: trimmed, answer: response.data }]);
    } catch {
      setExchanges((previous) => [...previous, { question: trimmed, failed: true }]);
    }
  };

  return (
    <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-3">
      <div>
        <h2 className="flex items-center gap-2 text-base sm:text-lg font-bold text-slate-900">
          <MessageCircleQuestion className="w-5 h-5 text-slate-500" aria-hidden="true" />
          Hỏi nhanh về phòng này
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Câu trả lời lấy từ nội dung của tin đăng và từ những gì chủ trọ đã trả lời. Điều gì chưa có, câu hỏi của bạn được chuyển cho chủ trọ.
        </p>
      </div>

      {landlordAnswers.length > 0 && (
        <div className="rounded-lg border border-slate-200">
          <h3 className="border-b border-slate-100 px-3 py-2 text-xs font-semibold text-slate-900">Chủ trọ đã trả lời</h3>
          <dl className="divide-y divide-slate-100">
            {landlordAnswers.map((item) => (
              <div key={`${item.topic}-${item.question ?? ""}-${item.answeredAt}`} className="px-3 py-2">
                <dt className="text-xs font-medium text-slate-700">
                  {item.question ?? `Về ${item.label}`}
                  <span className="font-normal text-slate-400"> · {formatDate(item.answeredAt)}</span>
                </dt>
                <dd className="mt-0.5 text-xs leading-relaxed text-slate-800">{item.answer}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {exchanges.length === 0 && (
        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_QUESTIONS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => submit(sample)}
              disabled={isLoading}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-60"
            >
              {sample}
            </button>
          ))}
        </div>
      )}

      {exchanges.length > 0 && (
        <ul className="space-y-3" aria-live="polite">
          {exchanges.map((exchange, index) => (
            <li key={`${index}-${exchange.question}`} className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-900">{exchange.question}</p>
              {exchange.failed || !exchange.answer ? (
                <p className="text-xs text-rose-600">Chưa trả lời được lúc này. Bạn thử lại sau hoặc hỏi trực tiếp chủ trọ.</p>
              ) : (
                <div
                  className={`rounded-lg border px-3 py-2 ${
                    exchange.answer.basis === "SAFETY" ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <p className="text-xs leading-relaxed text-slate-800">{exchange.answer.answer}</p>
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                    {exchange.answer.basis === "SAFETY" && <ShieldAlert className="w-3 h-3" aria-hidden="true" />}
                    {BASIS_NOTE[exchange.answer.basis]}
                  </p>
                  {exchange.answer.forwarded && (
                    <p className="mt-1 text-[11px] font-medium text-emerald-700">
                      Đã chuyển cho chủ trọ{exchange.answer.willNotify ? " · bạn sẽ được báo khi có trả lời" : ""}
                    </p>
                  )}
                  {exchange.answer.suggestContact && onContact && (
                    <button
                      type="button"
                      onClick={onContact}
                      className="mt-1.5 text-[11px] font-semibold text-[#e03c31] hover:underline cursor-pointer"
                    >
                      Liên hệ chủ trọ
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit(question);
        }}
        className="flex items-center gap-2"
      >
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          maxLength={300}
          placeholder="Ví dụ: phòng có máy giặt không?"
          aria-label="Câu hỏi về phòng này"
          className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-slate-500"
        />
        <button
          type="submit"
          disabled={isLoading || question.trim().length < 2}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          Hỏi
        </button>
      </form>
    </div>
  );
}
