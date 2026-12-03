"use client";

import React, { Suspense } from "react";
import { ListingManager } from "@/components/dashboard/ListingManager";
import { ListingQuestionsPanel } from "@/components/dashboard/ListingQuestionsPanel";

export default function ListingManagerPage() {
  return (
    <div className="space-y-4">
      <ListingQuestionsPanel />
      {/* ListingManager đọc bộ lọc từ URL (useSearchParams) nên cần nằm trong Suspense */}
      <Suspense fallback={<div className="py-12 text-center text-xs text-slate-400">Đang tải danh sách tin đăng...</div>}>
        <ListingManager />
      </Suspense>
    </div>
  );
}
