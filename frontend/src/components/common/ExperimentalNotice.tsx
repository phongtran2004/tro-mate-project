import { FlaskConical } from "lucide-react";

/**
 * Nhãn "Tính năng thử nghiệm": đặt ở đầu những màn hình có phần dữ liệu chưa được lưu lên máy chủ,
 * để người dùng biết rõ giới hạn thay vì tưởng dữ liệu đã được lưu vĩnh viễn.
 */
export function ExperimentalNotice({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="note"
      className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-5 text-amber-900"
    >
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
      <p>
        <span className="font-bold">Tính năng thử nghiệm.</span> {children}
      </p>
    </div>
  );
}
