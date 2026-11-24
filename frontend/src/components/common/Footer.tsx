"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Phone, Mail, MapPin, Headphones, QrCode } from "lucide-react";
import { HOTLINE, SUPPORT_EMAIL } from "@/lib/constants";

export function Footer() {
  const pathname = usePathname();

  // Không hiển thị Footer trên trang Bản đồ (/ban-do), Quản lý (/quan-ly) hoặc Quản trị Admin (/admin)
  // để các giao diện này đạt chuẩn ứng dụng full-screen / back-office chuyên nghiệp
  if (
    pathname === "/ban-do" ||
    pathname?.startsWith("/ban-do/") ||
    pathname?.startsWith("/quan-ly") ||
    pathname?.startsWith("/admin")
  ) {
    return null;
  }
  return (
    <footer className="bg-white border-t border-slate-200 mt-16 text-slate-600 text-xs">
      {/* Top Contact Bar */}
      <div className="border-b border-slate-100 bg-slate-50/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-50 text-[#e03c31] border border-red-100 flex items-center justify-center shrink-0">
              <Phone className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] text-slate-500 font-medium">Hotline tư vấn & hỗ trợ</p>
              <p className="text-base font-bold text-slate-900">{HOTLINE}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] text-slate-500 font-medium">Hỗ trợ khách hàng</p>
              <p className="text-sm font-bold text-slate-800">trogiup@tromate.vn</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] text-slate-500 font-medium">Chăm sóc khách hàng</p>
              <p className="text-sm font-bold text-slate-800">{SUPPORT_EMAIL}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-4 gap-8">
        {/* Col 1: Company Profile */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg overflow-hidden border border-slate-200">
              <Image src="/logo.jpg" alt="Trọ Mate" width={32} height={32} className="object-contain" />
            </div>
            <span className="font-extrabold text-[15px]">
              <span className="text-[#165037]">Trọ</span>
              <span className="text-[#ECA110] ml-0.5">Mate</span>
              <span className="text-slate-700 font-semibold ml-1.5">Vietnam</span>
            </span>
          </div>
          <p className="text-slate-500 text-[11px] leading-relaxed">
            Nền tảng tìm kiếm và quản lý phòng trọ ứng dụng trí tuệ nhân tạo (AI) hàng đầu Việt Nam. Giúp kết nối nhanh chóng hàng triệu người thuê phòng và chủ nhà trọ.
          </p>
          <div className="flex items-start gap-2 text-[11px] text-slate-500">
            <MapPin className="w-4 h-4 shrink-0 text-slate-400 mt-0.5" />
            <span>Tòa nhà Viettel Tower, 285 CMT8, Quận 10, TP. Hồ Chí Minh</span>
          </div>
        </div>

        {/* Col 2: Hướng dẫn */}
        <div>
          <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider mb-3">Hướng dẫn</h4>
          <ul className="space-y-2 text-xs">
            <li><Link href="/phong-tro" className="hover:text-[#e03c31] transition-colors">Tìm kiếm phòng trọ nhanh</Link></li>
            <li><Link href="/dang-tin" className="hover:text-[#e03c31] transition-colors">Quy trình đăng tin cho thuê</Link></li>
            <li><Link href="/bang-gia" className="hover:text-[#e03c31] transition-colors">Báo giá dịch vụ & VIP</Link></li>
            <li><Link href="/tro-mate-ai" className="hover:text-[#e03c31] transition-colors">Hỏi đáp với AI Trọ Mate</Link></li>
            <li><Link href="/tin-da-luu" className="hover:text-[#e03c31] transition-colors">Tin đăng đã lưu & Lịch sử</Link></li>
          </ul>
        </div>

        {/* Col 3: Quy định */}
        <div>
          <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider mb-3">Quy định & Chính sách</h4>
          <ul className="space-y-2 text-xs">
            <li><a href="#rules" className="hover:text-[#e03c31] transition-colors">Quy định đăng tin an toàn</a></li>
            <li><a href="#policy" className="hover:text-[#e03c31] transition-colors">Chính sách bảo mật thông tin</a></li>
            <li><a href="#terms" className="hover:text-[#e03c31] transition-colors">Điều khoản thỏa thuận sử dụng</a></li>
            <li><a href="#dispute" className="hover:text-[#e03c31] transition-colors">Giải quyết khiếu nại</a></li>
            <li><a href="#guideline" className="hover:text-[#e03c31] transition-colors">Kinh nghiệm thuê trọ tránh lừa đảo</a></li>
          </ul>
        </div>

        {/* Col 4: Tải app & Đăng ký nhận tin */}
        <div className="space-y-3">
          <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider">Đăng ký nhận tin mới</h4>
          <div className="flex">
            <input
              type="email"
              placeholder="Nhập email của bạn"
              className="bg-slate-50 text-xs px-3 py-2 rounded-l-lg border border-slate-300 focus:outline-none focus:border-[#e03c31] w-full"
            />
            <button className="bg-[#e03c31] hover:bg-[#c82b21] text-white px-3.5 rounded-r-lg font-bold text-xs transition-colors">
              Gửi
            </button>
          </div>

          <div className="pt-2 flex items-center gap-3">
            <div className="w-14 h-14 bg-slate-50 rounded-lg p-1 border border-slate-200 flex items-center justify-center">
              <QrCode className="w-10 h-10 text-slate-800" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-800">Tải ứng dụng Trọ Mate</p>
              <p className="text-[10px] text-slate-400">Có mặt trên App Store & Google Play</p>
            </div>
          </div>
        </div>
      </div>

      {/* Branches Info */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 border-t border-slate-100 text-[11px] text-slate-500 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <p className="font-bold text-slate-800 mb-1">Chi nhánh TP. Hồ Chí Minh</p>
          <p>Tầng 2, 3 Tháp B Tòa nhà Viettel, 285 Cách Mạng Tháng Tám, P.12, Q.10</p>
          <p>Hotline: 1900 6868</p>
        </div>
        <div>
          <p className="font-bold text-slate-800 mb-1">Chi nhánh Hà Nội</p>
          <p>Tầng 31, Keangnam Hanoi Landmark Tower, Nam Từ Liêm, Hà Nội</p>
          <p>Hotline: 1900 6868</p>
        </div>
        <div>
          <p className="font-bold text-slate-800 mb-1">Chi nhánh Đà Nẵng</p>
          <p>Tầng 9 Vĩnh Trung Plaza, 255-257 Hùng Vương, Thanh Khê, Đà Nẵng</p>
          <p>Hotline: 1900 6868</p>
        </div>
      </div>

      {/* Copyright & Trademark */}
      <div className="bg-slate-50 py-4 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-500">
          <div className="space-y-1 text-center sm:text-left">
            <p>© 2026 Trọ Mate - Bản quyền thuộc Công ty Cổ phần Công nghệ Trọ Mate Việt Nam.</p>
            <p>
              Trọ Mate ghi nhận các tin bạn xem và tìm kiếm để gợi ý phòng phù hợp hơn. Dữ liệu này
              không chứa thông tin cá nhân và không chia sẻ cho bên thứ ba.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="bg-rose-50 text-rose-800 px-2 py-0.5 rounded font-bold text-[10px] border border-rose-200">
              ĐÃ ĐĂNG KÝ BỘ CÔNG THƯƠNG
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

