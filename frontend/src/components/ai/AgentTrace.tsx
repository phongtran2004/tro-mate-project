import { AlertTriangle, CheckCircle2, MinusCircle, XCircle } from "lucide-react";

export interface AgentTraceStep {
  step: number;
  tool: string;
  label: string;
  icon: string;
  args: string;
  status: "ok" | "warning" | "skipped" | "error";
  summary: string;
}

const STATUS = {
  ok: { Icon: CheckCircle2, tone: "text-emerald-600", line: "border-emerald-200" },
  warning: { Icon: AlertTriangle, tone: "text-amber-600", line: "border-amber-200" },
  skipped: { Icon: MinusCircle, tone: "text-slate-400", line: "border-slate-200" },
  error: { Icon: XCircle, tone: "text-red-600", line: "border-red-200" },
} as const;

/** Dòng thời gian "Trợ lý đã thực hiện": các công cụ trợ lý tự gọi cho một yêu cầu nhiều bước, theo thứ tự. */
export function AgentTrace({ steps, compact = false }: { steps: AgentTraceStep[]; compact?: boolean }) {
  if (!steps.length) return null;
  return (
    <div className="mt-2 w-full rounded-lg border border-indigo-100 bg-indigo-50/40 p-2.5">
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-indigo-700">Trợ lý đã thực hiện</p>
      <ol className="space-y-1.5">
        {steps.map((step) => {
          const { Icon, tone, line } = STATUS[step.status] ?? STATUS.skipped;
          return (
            <li key={step.step} className={`flex items-start gap-2 border-l-2 pl-2 ${line}`}>
              <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${tone}`} />
              <div className="min-w-0 text-[11px] leading-4">
                <span className="font-semibold text-slate-800">
                  {step.step}. {step.label}
                </span>
                {!compact && step.args && <span className="text-slate-500"> · {step.args}</span>}
                <p className="text-slate-600">{step.summary}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
