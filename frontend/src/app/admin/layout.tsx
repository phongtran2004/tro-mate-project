"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminTopbar } from "@/components/admin/AdminTopbar";
import { toast } from "sonner";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, isAuthHydrated } = useAuth();

  // Helper kiểm tra quyền Admin bền bỉ từ mọi nguồn (Redux, localStorage, cookie)
  // Helper kiểm tra quyền Admin bền bỉ từ mọi nguồn (Redux, localStorage, cookie)
  const checkIsAdmin = () => {
    if (typeof window === "undefined") return true; // Trong SSR không redirect
    try {
      const userRole = (user?.role as string) || null;
      if (userRole === "ADMIN") return true;

      const rawUser = localStorage.getItem("tromate_user");
      const localRole = rawUser ? (JSON.parse(rawUser)?.role as string) : null;
      if (localRole === "ADMIN") return true;

      // Kiểm tra cookie tromate_role
      const cookieMatch = document.cookie.match(/(?:^|;\s*)tromate_role=([^;]+)/);
      if (cookieMatch && cookieMatch[1] === "ADMIN") return true;

      // Nếu có role rõ ràng nhưng KHÔNG PHẢI ADMIN (ví dụ USER, LANDLORD)
      if (localRole && localRole !== "ADMIN") return false;
      if (userRole && userRole !== "ADMIN") return false;

      // Nếu hoàn toàn không có thông tin xác thực nào
      const token = localStorage.getItem("tromate_access_token");
      if (!token && !isAuthenticated) return false;

      return false;
    } catch {
      return false;
    }
  };

  useEffect(() => {
    // Chỉ kiểm tra chuyển hướng sau khi auth đã hydrate xong trên client
    if (!isAuthHydrated) return;

    const isAdmin = checkIsAdmin();

    // Nếu người dùng KHÔNG PHẢI ADMIN (người dùng thường gõ link vào /admin) -> Chuyển về trang chủ
    // Nếu người dùng ĐÃ LÀ ADMIN và bị mất kết nối mạng / server tắt: VẪN Ở LẠI TRANG ADMIN, KHÔNG ĐÁ VỀ TRANG CHỦ!
    if (!isAdmin) {
      toast.error("Tài khoản không có quyền truy cập!", { id: "admin-access-denied" });
      router.replace("/");
    }
  }, [isAuthHydrated, user, isAuthenticated, router]);

  // Nếu là client và chắc chắn không phải admin thì không render nội dung quản trị
  if (isAuthHydrated && !checkIsAdmin()) {
    return null;
  }

  // Đã xác thực đúng quyền ADMIN: Cho phép vào Bảng điều hành Quản trị
  return (
    <div className="min-h-screen relative flex flex-col">
      {/* Background nền mờ bất động sản cao cấp */}
      <div
        className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-105 filter blur-[6px] brightness-[1.02]"
          style={{ backgroundImage: `url('/images/admin-bg.jpg')` }}
        />
        {/* Lớp phủ sáng sang trọng: loại bỏ sương tối, giữ cho không gian kiến trúc trong trẻo và tôn bật tuyệt đối độ tương phản của chữ và thẻ */}
        <div className="absolute inset-0 bg-white/40" />
        <div className="absolute inset-0 bg-gradient-to-b from-white/50 via-slate-50/20 to-slate-100/40" />
      </div>

      <div className="relative z-10 flex flex-col min-h-screen">
        <AdminTopbar />
        <div className="flex-1 flex flex-col lg:flex-row min-w-0">
          <AdminSidebar />
          <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto w-full min-w-0">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}


