import Link from "next/link";
import { Compass } from "lucide-react";

/**
 * Trang thay thế cho một chức năng thuộc "hướng phát triển tiếp theo":
 * nói rõ chức năng chưa mở và đưa người dùng về nơi đang dùng được.
 */
export function FutureFeatureNotice({
  title,
  description,
  backHref,
  backLabel,
}: {
  title: string;
  description: string;
  backHref: string;
  backLabel: string;
}) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
        <Compass className="h-6 w-6 text-slate-500" aria-hidden="true" />
      </span>
      <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">
        Hướng phát triển tiếp theo
      </p>
      <h1 className="mt-1 text-lg font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
      <Link
        href={backHref}
        className="mt-6 inline-flex items-center rounded-lg bg-[#e03c31] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#c8342a]"
      >
        {backLabel}
      </Link>
    </div>
  );
}
