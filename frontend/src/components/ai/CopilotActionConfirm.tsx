"use client";

import React, { useState } from "react";
import { CalendarCheck, CalendarX, Check, Loader2 } from "lucide-react";
import type { ChatActionItem } from "@/store/api/aiApi";
import { useQuickBookViewingMutation, useUpdateAppointmentMutation } from "@/store/api/leadApi";

/** Các việc trợ lý đã soạn sẵn và chỉ thực hiện khi người dùng bấm xác nhận. */
export function isConfirmableAction(action: ChatActionItem): boolean {
  return action.actionType === "CONFIRM_APPOINTMENT" || action.actionType === "CANCEL_APPOINTMENT";
}

type Phase = "idle" | "asking" | "working" | "done" | "failed";

function errorMessage(error: unknown, fallback: string): string {
  const message = (error as { data?: { message?: unknown } })?.data?.message;
  if (typeof message === "string" && message.trim()) return message;
  if (Array.isArray(message) && typeof message[0] === "string") return message[0];
  return fallback;
}

/**
 * Thẻ xác nhận trong khung chat. Trợ lý chỉ soạn nội dung (phòng nào, lúc nào); yêu cầu chỉ được gửi tới
 * máy chủ khi người dùng bấm nút ở đây, qua đúng API đặt lịch và hủy lịch thông thường.
 */
export function CopilotActionConfirm({ action }: { action: ChatActionItem }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [bookViewing] = useQuickBookViewingMutation();
  const [updateAppointment] = useUpdateAppointmentMutation();

  const meta = action.metadata ?? {};
  const title: string = meta.listingTitle || "Phòng trọ";
  const when: string = meta.displayTime || "";
  const isCancel = action.actionType === "CANCEL_APPOINTMENT";

  const run = async () => {
    setPhase("working");
    setError("");
    try {
      if (isCancel) {
        await updateAppointment({ id: meta.appointmentId, status: "CANCELLED" }).unwrap();
      } else {
        await bookViewing({ listingId: meta.listingId, scheduledAt: meta.scheduledAt }).unwrap();
      }
      setPhase("done");
    } catch (err) {
      setError(errorMessage(err, isCancel ? "Chưa hủy được lịch. Vui lòng thử lại." : "Chưa gửi được yêu cầu đặt lịch. Vui lòng thử lại."));
      setPhase("failed");
    }
  };

  if (phase === "done") {
    return (
      <div role="status" className="w-full rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">
        <p className="flex items-center gap-1.5 font-semibold">
          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {isCancel ? "Đã hủy lịch" : "Đã gửi yêu cầu xem phòng"}
        </p>
        <p className="mt-1 text-emerald-800">
          {isCancel
            ? `Lịch ${when} · ${title} đã được hủy và chủ trọ đã được báo.`
            : `${when} · ${title}. Lịch chốt khi chủ trọ xác nhận; bạn sẽ nhận thông báo và được nhắc trước giờ hẹn.`}
        </p>
      </div>
    );
  }

  const Icon = isCancel ? CalendarX : CalendarCheck;
  const working = phase === "working";

  return (
    <div className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5">
      <p className="flex items-start gap-1.5 text-xs text-slate-700">
        <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
        <span>
          <span className="font-semibold text-slate-900">{when}</span>
          <span className="text-slate-500"> · {title}</span>
        </span>
      </p>

      {phase === "failed" && (
        <p role="alert" className="mt-1.5 text-xs text-rose-700">
          {error}
        </p>
      )}

      <div className="mt-2 flex flex-wrap gap-1.5">
        {isCancel && phase !== "asking" && !working ? (
          <button
            type="button"
            onClick={() => setPhase("asking")}
            className="h-8 rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Hủy lịch này
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={run}
              disabled={working}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer ${
                isCancel ? "bg-rose-600 hover:bg-rose-700" : "bg-slate-900 hover:bg-slate-800"
              }`}
            >
              {working && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              {isCancel ? "Xác nhận hủy" : phase === "failed" ? "Thử lại" : "Xác nhận đặt lịch"}
            </button>
            {isCancel && !working && (
              <button
                type="button"
                onClick={() => setPhase("idle")}
                className="h-8 rounded-md px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Giữ lịch
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
