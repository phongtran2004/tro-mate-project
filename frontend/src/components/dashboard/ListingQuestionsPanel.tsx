"use client";

import React, { useState } from "react";
import { MessageCircleQuestion } from "lucide-react";
import { toast } from "sonner";
import {
  useAnswerListingQuestionMutation,
  useDismissListingQuestionMutation,
  useGetMyListingQuestionsQuery,
  type OpenQuestionGroup,
} from "@/store/api/aiApi";

const OTHER_TOPIC = "OTHER";
const MAX_ANSWER = 500;

function groupKey(group: OpenQuestionGroup): string {
  return group.questionId ?? `${group.listingId}|${group.topic}`;
}

function errorMessage(error: unknown): string {
  const message = (error as { data?: { message?: unknown } })?.data?.message;
  if (typeof message === "string" && message.trim()) return message;
  if (Array.isArray(message) && typeof message[0] === "string") return message[0];
  return "Chưa lưu được câu trả lời. Vui lòng thử lại.";
}

function QuestionRow({ group }: { group: OpenQuestionGroup }) {
  const [answer, setAnswer] = useState("");
  const [applyToProperty, setApplyToProperty] = useState(false);
  const [sendAnswer, { isLoading: isSaving }] = useAnswerListingQuestionMutation();
  const [dismiss, { isLoading: isDismissing }] = useDismissListingQuestionMutation();
  const isOther = group.topic === OTHER_TOPIC;
  const inputId = `answer-${groupKey(group)}`;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = answer.trim();
    if (text.length < 2) return;
    try {
      const result = await sendAnswer({
        listingId: group.listingId,
        topic: group.topic,
        answer: text,
        applyToProperty: isOther ? undefined : applyToProperty,
        questionId: group.questionId,
      }).unwrap();
      toast.success(
        result.notified > 0
          ? `Đã lưu câu trả lời và báo cho ${result.notified} người đã hỏi`
          : "Đã lưu câu trả lời. Người hỏi sau sẽ được trả lời tự động.",
      );
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const skip = async () => {
    try {
      await dismiss({ listingId: group.listingId, topic: group.topic, questionId: group.questionId }).unwrap();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <p className="text-sm font-semibold text-slate-900">
          {isOther ? "Câu hỏi riêng" : `Hỏi về ${group.topicLabel}`}
        </p>
        {group.count > 1 && <span className="text-xs text-slate-500">{group.count} người hỏi</span>}
      </div>
      <p className="mt-0.5 truncate text-xs text-slate-500">
        {group.listingTitle}
        {group.propertyName ? ` · ${group.propertyName}` : ""}
      </p>

      <ul className="mt-2 space-y-1">
        {group.samples.map((sample) => (
          <li key={sample} className="border-l-2 border-slate-200 pl-2.5 text-sm text-slate-700">
            {sample}
          </li>
        ))}
      </ul>

      <form onSubmit={submit} className="mt-3 space-y-2">
        <label htmlFor={inputId} className="sr-only">
          Câu trả lời cho {isOther ? "câu hỏi này" : group.topicLabel}
        </label>
        <textarea
          id={inputId}
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
          maxLength={MAX_ANSWER}
          rows={2}
          placeholder={isOther ? "Trả lời câu hỏi này" : "Trả lời một lần, hệ thống sẽ dùng lại cho những người hỏi sau"}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-500"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {isOther ? (
            <span className="text-xs text-slate-500">Câu trả lời sẽ hiển thị công khai trên trang tin.</span>
          ) : (
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={applyToProperty}
                onChange={(event) => setApplyToProperty(event.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Dùng cho mọi phòng trong dãy trọ này
            </label>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={skip}
              disabled={isDismissing || isSaving}
              className="h-8 rounded-md px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
            >
              Bỏ qua
            </button>
            <button
              type="submit"
              disabled={isSaving || answer.trim().length < 2}
              className="h-8 rounded-md bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSaving ? "Đang lưu..." : "Trả lời"}
            </button>
          </div>
        </div>
      </form>
    </li>
  );
}

/**
 * Câu hỏi của người tìm phòng mà tin đăng chưa có thông tin. Chủ trọ trả lời một lần cho mỗi chủ đề;
 * từ đó hệ thống tự trả lời những người hỏi sau và báo cho những người đã hỏi. Không hiện khi không có câu hỏi.
 */
export function ListingQuestionsPanel() {
  const { data: groups = [] } = useGetMyListingQuestionsQuery();
  const [showAll, setShowAll] = useState(false);
  if (groups.length === 0) return null;
  const visible = showAll ? groups : groups.slice(0, 3);

  return (
    <section aria-labelledby="listing-questions-heading" className="rounded-xl border border-slate-200 bg-white">
      <header className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
        <MessageCircleQuestion className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
        <div>
          <h2 id="listing-questions-heading" className="text-base font-semibold text-slate-900">
            Câu hỏi của khách <span className="font-normal text-slate-500">· {groups.length}</span>
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Đây là những điều khách hỏi mà tin đăng chưa nêu. Bạn trả lời một lần, những người hỏi sau được trả lời tự động.
          </p>
        </div>
      </header>
      <ul className="divide-y divide-slate-100">
        {visible.map((group) => (
          <QuestionRow key={groupKey(group)} group={group} />
        ))}
      </ul>
      {groups.length > 3 && (
        <div className="border-t border-slate-100 px-5 py-3">
          <button
            type="button"
            onClick={() => setShowAll((value) => !value)}
            className="text-xs font-semibold text-slate-700 hover:underline cursor-pointer"
          >
            {showAll ? "Thu gọn" : `Xem thêm ${groups.length - 3} chủ đề`}
          </button>
        </div>
      )}
    </section>
  );
}
