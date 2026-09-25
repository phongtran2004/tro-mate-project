"use client";

import React from "react";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { DashboardSidebar } from "@/components/dashboard/DashboardSidebar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isAuthHydrated } = useAuth();

  useEffect(() => {
    if (isAuthHydrated && !isAuthenticated) {
      router.replace(`/?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [isAuthHydrated, isAuthenticated, pathname, router]);

  if (!isAuthHydrated || !isAuthenticated) return null;

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#f4f5f7] flex flex-col lg:flex-row">
      <DashboardSidebar />
      <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto w-full min-w-0">
        {children}
      </main>
    </div>
  );
}

