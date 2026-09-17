"use client";

import React from "react";
import Link from "next/link";
import {
  Eye,
  Users,
  Layers,
  Home,
  PlusCircle,
  ArrowUpRight,
  Sparkles,
  Building
} from "lucide-react";
import DashboardPromoBanner from "@/components/dashboard/DashboardPromoBanner";
import { useAuth } from "@/context/AuthContext";
import { useListings } from "@/context/ListingContext";
import { useLeads } from "@/context/LeadContext";
import { useProperty } from "@/context/PropertyContext";

export default function DashboardOverviewPage() {
  const { user } = useAuth();
  const { userListings } = useListings();
  const { leads } = useLeads();
  const { properties } = useProperty();

  const totalViews = userListings.reduce((acc, curr) => acc + curr.performance.views, 0);
  const totalLeads = leads.length;
  const activeListingsCount = userListings.filter((l) => l.status === "ACTIVE").length;
  const totalRooms = properties.reduce((acc, curr) => acc + curr.rooms.length, 0);
  const occupiedRooms = properties.reduce((acc, curr) => acc + curr.occupiedRoomsCount, 0);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-[#b91c1c] rounded-xl p-6 sm:p-8 text-white shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 bg-red-900/70 text-amber-300 text-xs font-semibold px-3 py-0.5 rounded-full mb-2 border border-amber-300/30">
            <Sparkles className="w-3.5 h-3.5" /> Trung tâm Quản trị Chủ trọ
          </span>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Xin chào, {user?.fullName || "Trần Phong"} 👋
          </h1>
          <p className="text-xs text-red-100 mt-1">
            Chào mừng bạn quay lại hệ thống quản lý phòng trọ Trọ Mate.
          </p>
        </div>

        <Link
          href="/dang-tin"
          className="inline-flex items-center justify-center gap-2 bg-white text-[#e03c31] hover:bg-slate-50 font-bold text-xs sm:text-sm px-4 py-2.5 rounded-lg shadow-xs transition-colors self-start sm:self-auto"
        >
          <PlusCircle className="w-4 h-4" /> Đăng tin phòng mới
        </Link>
      </div>

      {/* Banner giới thiệu dịch vụ hệ thống (Tự động luân chuyển) */}
      <DashboardPromoBanner />

      {/* 4 Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-red-50 text-[#e03c31] border border-red-100 flex items-center justify-center shrink-0">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Tổng lượt xem tin</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{totalViews.toLocaleString("vi-VN")}</p>
            <span className="text-[10px] text-emerald-600 font-semibold">+18.5% so với tuần trước</span>
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Khách hàng quan tâm</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{totalLeads}</p>
            <span className="text-[10px] text-blue-600 font-semibold">2 khách mới hôm nay</span>
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Tin đang hiển thị</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{activeListingsCount}</p>
            <span className="text-[10px] text-slate-400">100% hoạt động</span>
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 border border-purple-100 flex items-center justify-center shrink-0">
            <Home className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Phòng thực tế</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-900">{occupiedRooms} / {totalRooms}</p>
            <span className="text-[10px] text-purple-600 font-semibold">Đã cho thuê {totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0}%</span>
          </div>
        </div>
      </div>

      {/* Quick Action Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
        {/* Recent Leads */}
        <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm sm:text-base text-slate-900">Khách hàng mới liên hệ</h2>
            <Link href="/quan-ly/khach-hang" className="text-xs text-[#e03c31] font-semibold hover:underline flex items-center">
              Xem tất cả <ArrowUpRight className="w-3.5 h-3.5 ml-0.5" />
            </Link>
          </div>

          <div className="space-y-2">
            {leads.slice(0, 3).map((lead) => (
              <div key={lead.id} className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-slate-900">{lead.customerName}</p>
                  <p className="text-[11px] text-slate-500">{lead.phoneNumber} · {lead.listingTitle.slice(0, 35)}...</p>
                </div>
                <span className="bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold px-2 py-0.5 rounded">
                  {lead.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Real Property Units Summary */}
        <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm sm:text-base text-slate-900">Dãy trọ & Tòa nhà thực tế</h2>
            <Link href="/quan-ly/day-tro" className="text-xs text-[#e03c31] font-semibold hover:underline flex items-center">
              Quản lý dãy trọ <ArrowUpRight className="w-3.5 h-3.5 ml-0.5" />
            </Link>
          </div>

          <div className="space-y-2">
            {properties.map((prop) => (
              <div key={prop.id} className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-red-50 text-[#e03c31] border border-red-100">
                    <Building className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">{prop.name}</p>
                    <p className="text-[11px] text-slate-500">{prop.address}, {prop.district}</p>
                  </div>
                </div>
                <span className="font-bold text-slate-800">
                  {prop.occupiedRoomsCount}/{prop.rooms.length} phòng
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

