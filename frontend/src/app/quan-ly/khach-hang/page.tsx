"use client";

import React, { Suspense } from "react";
import { LeadManager } from "@/components/dashboard/LeadManager";

export default function LeadManagerPage() {
  return (
    // LeadManager đọc bộ lọc từ URL (useSearchParams) nên cần nằm trong Suspense
    <Suspense fallback={<div className="py-12 text-center text-xs text-slate-400">Đang tải danh sách khách hàng...</div>}>
      <LeadManager />
    </Suspense>
  );
}
