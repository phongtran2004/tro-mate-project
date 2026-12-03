"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Đọc/ghi bộ lọc danh sách trên URL (?status=PUBLISHED&sort=views...) để thẻ chỉ số có thể mở thẳng danh sách đã lọc,
 * và người dùng tải lại trang hay chia sẻ đường dẫn vẫn giữ nguyên bộ lọc.
 * Component dùng hook này phải nằm trong <Suspense> (yêu cầu của useSearchParams khi build).
 */
export function useQueryFilters() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const get = useCallback((key: string): string | null => searchParams.get(key), [searchParams]);

  /** Cập nhật nhiều tham số một lúc; giá trị null hoặc rỗng sẽ xóa tham số khỏi URL. */
  const set = useCallback(
    (updates: Record<string, string | null | undefined>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  return { get, set };
}
