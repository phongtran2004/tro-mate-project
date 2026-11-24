"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  DollarSign,
  TrendingUp,
  CreditCard,
  QrCode,
  Send,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Plus,
  Search,
  FileSpreadsheet,
  Building,
  Check,
  ExternalLink,
  MessageSquare,
  Printer,
  Copy,
} from "lucide-react";
import { ExperimentalNotice } from "@/components/common/ExperimentalNotice";
import { useInvoice } from "@/context/InvoiceContext";
import { useProperty } from "@/context/PropertyContext";
import { InvoiceItem, InvoiceStatus } from "@/types/invoice";
import { formatCurrency, formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { toast } from "sonner";
import { ZaloIcon } from "@/components/common/ZaloIcon";

export function InvoiceManager() {
  const {
    invoices,
    bankConfig,
    revenueSummary,
    markInvoicePaid,
    sendZaloReminder,
    sendBulkZaloReminders,
    createInvoice,
    generateVietQrUrl,
  } = useInvoice();

  const { properties } = useProperty();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | "ALL">("ALL");

  // Selected Invoices for Bulk Zalo Reminders
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<string[]>([]);

  // QR Modal
  const [activeQrInvoice, setActiveQrInvoice] = useState<InvoiceItem | null>(null);

  // New Invoice Modal
  const [isNewInvoiceOpen, setIsNewInvoiceOpen] = useState(false);
  const [newPropName, setNewPropName] = useState(properties[0]?.name || "");
  const [newRoomNumber, setNewRoomNumber] = useState("");
  const [newTenantName, setNewTenantName] = useState("");
  const [newTenantPhone, setNewTenantPhone] = useState("");
  const [newMonthYear, setNewMonthYear] = useState(`${String(new Date().getMonth() + 1).padStart(2, "0")}/${new Date().getFullYear()}`);
  const [newDueDate, setNewDueDate] = useState(new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]);
  const [newRoomRent, setNewRoomRent] = useState(3500000);
  const [newElecPrev, setNewElecPrev] = useState(0);
  const [newElecCur, setNewElecCur] = useState(0);
  const [newWaterPrev, setNewWaterPrev] = useState(0);
  const [newWaterCur, setNewWaterCur] = useState(0);
  const [newInternetFee, setNewInternetFee] = useState(100000);
  const [newServiceFee, setNewServiceFee] = useState(50000);

  // Synchronize newPropName when properties load
  useEffect(() => {
    if (properties.length > 0 && !newPropName) {
      setNewPropName(properties[0].name);
    }
  }, [properties, newPropName]);

  // Filter Invoices
  const filteredInvoices = invoices.filter((inv) => {
    const matchesStatus = statusFilter === "ALL" || inv.status === statusFilter;
    const matchesSearch =
      inv.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inv.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inv.tenantName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inv.tenantPhone.includes(searchQuery);
    return matchesStatus && matchesSearch;
  });

  const handleCreateInvoiceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const elecUsed = Math.max(0, newElecCur - newElecPrev);
    const elecTotal = elecUsed * 3800;
    const waterUsed = Math.max(0, newWaterCur - newWaterPrev);
    const waterTotal = waterUsed * 25000;
    const totalAmount = newRoomRent + elecTotal + waterTotal + newInternetFee + newServiceFee;

    createInvoice({
      propertyName: newPropName,
      roomNumber: newRoomNumber,
      tenantName: newTenantName,
      tenantPhone: newTenantPhone,
      monthYear: newMonthYear,
      dueDate: newDueDate,
      roomRent: newRoomRent,
      electricity: { previous: newElecPrev, current: newElecCur, unitPrice: 3800, total: elecTotal },
      water: { previous: newWaterPrev, current: newWaterCur, unitPrice: 25000, total: waterTotal },
      internetFee: newInternetFee,
      serviceFee: newServiceFee,
      totalAmount,
    });

    setIsNewInvoiceOpen(false);
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedInvoiceIds(filteredInvoices.map((i) => i.id));
    } else {
      setSelectedInvoiceIds([]);
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedInvoiceIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Quản lý Doanh thu & Hóa đơn tự động
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Theo dõi dòng tiền, tự động gửi hóa đơn Zalo ZNS và tạo mã VietQR Napas 247 gạch nợ
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={() => setIsNewInvoiceOpen(true)}
            variant="primary"
            size="sm"
            className="bg-[#e03c31] font-bold text-xs shadow-xs"
          >
            <Plus className="w-4 h-4 mr-1" /> Lập hóa đơn mới
          </Button>
        </div>
      </div>

      <ExperimentalNotice>
        Hóa đơn và cấu hình tài khoản nhận tiền hiện chỉ lưu trên trình duyệt này, chưa đồng bộ lên máy
        chủ, nên sẽ không xuất hiện trên thiết bị khác và bị xóa khi đăng xuất. Chức năng gửi hóa đơn
        qua Zalo đang ở chế độ mô phỏng, chưa gửi tin nhắn thật.
      </ExperimentalNotice>

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <span className="text-xs font-semibold text-slate-500">Tổng doanh thu dự kiến (T8)</span>
          <p className="text-xl sm:text-2xl font-bold text-slate-900">
            {formatCurrency(revenueSummary.totalExpectedRevenue)}
          </p>
          <span className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" /> {revenueSummary.totalInvoicesCount} hóa đơn đã lập
          </span>
        </div>

        <div className="bg-emerald-50/70 p-4 rounded-xl border border-emerald-200 shadow-xs space-y-1">
          <span className="text-xs font-semibold text-emerald-800">Đã thực thu về ví/ngân hàng</span>
          <p className="text-xl sm:text-2xl font-bold text-emerald-700">
            {formatCurrency(revenueSummary.totalCollectedRevenue)}
          </p>
          <span className="text-[11px] text-emerald-700 font-semibold">
            {revenueSummary.paidInvoicesCount} / {revenueSummary.totalInvoicesCount} phòng đã hoàn tất
          </span>
        </div>

        <div className="bg-amber-50/70 p-4 rounded-xl border border-amber-200 shadow-xs space-y-1">
          <span className="text-xs font-semibold text-amber-900">Còn chờ khách đóng tiền</span>
          <p className="text-xl sm:text-2xl font-bold text-amber-800">
            {formatCurrency(revenueSummary.totalPendingRevenue)}
          </p>
          <span className="text-[11px] text-amber-800 font-semibold">
            Đã gửi thông báo Zalo nhắc lịch
          </span>
        </div>

        <div className="bg-rose-50/70 p-4 rounded-xl border border-rose-200 shadow-xs space-y-1">
          <span className="text-xs font-semibold text-rose-900">Nợ quá hạn cần xử lý</span>
          <p className="text-xl sm:text-2xl font-bold text-rose-700">
            {formatCurrency(revenueSummary.totalOverdueRevenue)}
          </p>
          <span className="text-[11px] text-rose-700 font-semibold">
            Cần liên hệ gọi điện nhắc trực tiếp
          </span>
        </div>
      </div>

      {/* Bank Account VietQR Notice Banner */}
      <div className="bg-emerald-50 rounded-xl border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-bold text-sm text-emerald-950">
              Tài khoản nhận tiền tự động: {bankConfig.bankName} - STK: {bankConfig.accountNumber} ({bankConfig.accountHolderName})
            </h4>
            <p className="text-xs text-emerald-700 mt-0.5">
              Hệ thống tự động nhúng mã VietQR động vào tin nhắn Zalo gửi khách. Tiền chuyển thẳng về tài khoản của bạn.
            </p>
          </div>
        </div>

        <Link
          href="/quan-ly/tai-khoan"
          className="text-xs font-bold text-emerald-800 bg-white hover:bg-emerald-100/50 px-3 py-1.5 rounded-lg border border-emerald-300 transition-colors whitespace-nowrap text-center"
        >
          Đổi tài khoản ngân hàng
        </Link>
      </div>

      {/* Search, Filter & Bulk Actions Bar */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm theo mã HĐ, số phòng, tên khách, SĐT..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 text-xs rounded-lg border border-slate-300 focus:border-[#e03c31] outline-none"
            />
          </div>

          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
            <button
              onClick={() => setStatusFilter("ALL")}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${statusFilter === "ALL"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
            >
              Tất cả ({invoices.length})
            </button>
            <button
              onClick={() => setStatusFilter("UNPAID")}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${statusFilter === "UNPAID"
                ? "bg-amber-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
            >
              Chờ thanh toán ({invoices.filter((i) => i.status === "UNPAID").length})
            </button>
            <button
              onClick={() => setStatusFilter("OVERDUE")}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${statusFilter === "OVERDUE"
                ? "bg-rose-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
            >
              Quá hạn ({invoices.filter((i) => i.status === "OVERDUE").length})
            </button>
            <button
              onClick={() => setStatusFilter("PAID")}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${statusFilter === "PAID"
                ? "bg-emerald-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
            >
              Đã thanh toán ({invoices.filter((i) => i.status === "PAID").length})
            </button>
          </div>
        </div>

        {/* Bulk Action Bar */}
        {selectedInvoiceIds.length > 0 && (
          <div className="flex items-center justify-between p-2.5 bg-blue-50 rounded-lg border border-blue-200 text-xs animate-in fade-in duration-100">
            <span className="font-bold text-blue-900">
              Đã chọn {selectedInvoiceIds.length} hóa đơn
            </span>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                sendBulkZaloReminders(selectedInvoiceIds);
                setSelectedInvoiceIds([]);
              }}
              className="bg-blue-600 hover:bg-blue-700 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <ZaloIcon className="w-3.5 h-3.5" /> Gửi nhắc Zalo hàng loạt
            </Button>
          </div>
        )}

        {/* Invoices Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-bold">
                <th className="p-3 w-10">
                  <input
                    type="checkbox"
                    checked={
                      selectedInvoiceIds.length === filteredInvoices.length &&
                      filteredInvoices.length > 0
                    }
                    onChange={handleSelectAll}
                    className="rounded text-[#e03c31] focus:ring-red-500"
                  />
                </th>
                <th className="p-3">Mã Hóa Đơn</th>
                <th className="p-3">Phòng / Khách thuê</th>
                <th className="p-3">Kỳ / Hạn đóng</th>
                <th className="p-3">Chi tiết phí (Điện / Nước)</th>
                <th className="p-3 font-bold text-right">Tổng tiền</th>
                <th className="p-3 text-center">Trạng thái</th>
                <th className="p-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400">
                    Không tìm thấy hóa đơn nào
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => {
                  const isPaid = inv.status === "PAID";
                  const isOverdue = inv.status === "OVERDUE";
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedInvoiceIds.includes(inv.id)}
                          onChange={() => handleToggleSelect(inv.id)}
                          className="rounded text-[#e03c31] focus:ring-red-500"
                        />
                      </td>

                      <td className="p-3">
                        <span className="font-mono font-bold text-slate-900 block">{inv.code}</span>
                        <span className="text-[10px] text-slate-400">{inv.propertyName}</span>
                      </td>

                      <td className="p-3">
                        <span className="font-bold text-slate-900 block">{inv.roomNumber}</span>
                        <span className="text-slate-600">{inv.tenantName} ({inv.tenantPhone})</span>
                      </td>

                      <td className="p-3">
                        <span className="font-bold text-slate-800 block">Tháng {inv.monthYear}</span>
                        <span className={`text-[11px] ${isOverdue ? "text-rose-600 font-bold" : "text-slate-500"}`}>
                          Hạn: {inv.dueDate}
                        </span>
                      </td>

                      <td className="p-3 space-y-0.5 text-[11px] text-slate-600">
                        <div>
                          Điện: {inv.electricity.current - inv.electricity.previous} kWh (
                          {formatCurrency(inv.electricity.total)})
                        </div>
                        <div>
                          Nước: {inv.water.current - inv.water.previous} m³ (
                          {formatCurrency(inv.water.total)})
                        </div>
                      </td>

                      <td className="p-3 text-right">
                        <span className="font-bold text-sm text-[#e03c31] block">
                          {formatCurrency(inv.totalAmount)}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {inv.zaloSentCount > 0
                            ? `Đã gửi Zalo ${inv.zaloSentCount} lần`
                            : "Chưa gửi Zalo"}
                        </span>
                      </td>

                      <td className="p-3 text-center">
                        <span
                          className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full ${isPaid
                            ? "bg-emerald-100 text-emerald-800"
                            : isOverdue
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                            }`}
                        >
                          {isPaid ? "ĐÃ THANH TOÁN" : isOverdue ? "QUÁ HẠN" : "CHỜ THANH TOÁN"}
                        </span>
                      </td>

                      <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                        {/* Nút VietQR */}
                        <button
                          onClick={() => setActiveQrInvoice(inv)}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700"
                          title="Xem mã VietQR Napas 247"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>

                        {/* Nút Gửi Zalo */}
                        <button
                          onClick={() => sendZaloReminder(inv.id)}
                          className="p-1.5 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 flex items-center justify-center"
                          title="Gửi hóa đơn qua Zalo"
                        >
                          <ZaloIcon className="w-4 h-4" />
                        </button>

                        {/* Nút Gạch Nợ / Đã thanh toán */}
                        {!isPaid && (
                          <button
                            onClick={() => markInvoicePaid(inv.id)}
                            className="p-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold"
                            title="Xác nhận đã nhận tiền (Gạch nợ)"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal 1: Xem Mã VietQR Động */}
      <Modal
        isOpen={!!activeQrInvoice}
        onClose={() => setActiveQrInvoice(null)}
        title="Mã Thanh Toán VietQR Tự Động"
        maxWidth="sm"
      >
        {activeQrInvoice && (
          <div className="space-y-4 text-center">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
              <p className="font-bold text-slate-900 text-sm">
                {activeQrInvoice.propertyName} - {activeQrInvoice.roomNumber}
              </p>
              <p className="text-slate-600 mt-0.5">
                Khách thuê: <strong>{activeQrInvoice.tenantName}</strong> ({activeQrInvoice.tenantPhone})
              </p>
            </div>

            {/* QR Image */}
            {generateVietQrUrl(activeQrInvoice) ? (
              <div className="bg-white p-3 rounded-2xl border-2 border-emerald-500 shadow-md inline-block">
                <div className="w-64 h-64 relative mx-auto">
                  <Image
                    src={generateVietQrUrl(activeQrInvoice)}
                    alt="VietQR Napas 247"
                    fill
                    className="object-contain"
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900">
                Chưa thể tạo mã QR vì bạn chưa thiết lập tài khoản ngân hàng nhận tiền. Vui lòng cấu
                hình ngân hàng và số tài khoản của bạn trước.
              </div>
            )}

            {/* Info Box */}
            <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 text-left text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-600">Số tiền:</span>
                <span className="font-bold text-base text-[#e03c31]">
                  {formatCurrency(activeQrInvoice.totalAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Nội dung chuyển khoản:</span>
                <span className="font-mono font-bold text-slate-900">
                  {activeQrInvoice.paymentRefCode}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Tài khoản thụ hưởng:</span>
                <span className="font-bold text-slate-800">
                  {bankConfig.accountNumber} ({bankConfig.bankId})
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(
                    `Kính gửi bạn ${activeQrInvoice.tenantName}, Hóa đơn tiền phòng tháng ${activeQrInvoice.monthYear} của ${activeQrInvoice.roomNumber} là ${formatCurrency(activeQrInvoice.totalAmount)}. Vui lòng thanh toán qua STK ${bankConfig.accountNumber} (${bankConfig.bankId}) với nội dung: ${activeQrInvoice.paymentRefCode}. Cảm ơn bạn!`
                  );
                  toast.success("Đã copy nội dung thông báo vào bộ nhớ tạm!");
                }}
                className="flex-1 text-xs"
              >
                <Copy className="w-3.5 h-3.5 mr-1" /> Copy tin nhắn
              </Button>

              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  sendZaloReminder(activeQrInvoice.id);
                  setActiveQrInvoice(null);
                }}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <ZaloIcon className="w-3.5 h-3.5" /> Gửi Zalo ngay
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal 2: Tạo Mới Hóa Đơn */}
      <Modal
        isOpen={isNewInvoiceOpen}
        onClose={() => setIsNewInvoiceOpen(false)}
        title="Lập Hóa Đơn Thu Tiền Phòng Mới"
        maxWidth="md"
      >
        <form onSubmit={handleCreateInvoiceSubmit} className="space-y-4">
          {properties.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Dãy trọ / Tòa nhà *</label>
              <CustomDropdown
                value={newPropName}
                options={properties.map((p) => ({ label: p.name, value: p.name }))}
                onChange={(val) => {
                  setNewPropName(val);
                  const selectedProp = properties.find((p) => p.name === val);
                  if (selectedProp && selectedProp.rooms.length > 0) {
                    const firstRoom = selectedProp.rooms[0];
                    setNewRoomNumber(firstRoom.roomNumber);
                    setNewTenantName(firstRoom.currentTenant?.fullName || "");
                    setNewTenantPhone(firstRoom.currentTenant?.phone || "");
                    setNewRoomRent(firstRoom.basePrice || 3500000);
                  }
                }}
                variant="filter-white"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Số / Mã phòng *"
              value={newRoomNumber}
              onChange={(e) => setNewRoomNumber(e.target.value)}
              placeholder="VD: P.101"
              required
            />
            <Input
              label="Kỳ thu phí (Tháng/Năm) *"
              value={newMonthYear}
              onChange={(e) => setNewMonthYear(e.target.value)}
              placeholder="08/2026"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Họ tên khách thuê *"
              value={newTenantName}
              onChange={(e) => setNewTenantName(e.target.value)}
              required
            />
            <Input
              label="Số điện thoại nhận Zalo *"
              value={newTenantPhone}
              onChange={(e) => setNewTenantPhone(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Tiền phòng (VNĐ) *"
              type="number"
              value={newRoomRent}
              onChange={(e) => setNewRoomRent(Number(e.target.value))}
              required
            />
            <Input
              label="Hạn chót thanh toán"
              type="date"
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
            />
          </div>

          {/* Điện nước */}
          <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
            <div className="space-y-2">
              <label className="text-xs font-bold text-amber-800">Chỉ số Điện (3.800đ/kWh)</label>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="number"
                  placeholder="Đầu"
                  value={newElecPrev}
                  onChange={(e) => setNewElecPrev(Number(e.target.value))}
                  className="w-full text-xs p-1.5 bg-white border border-slate-300 rounded"
                />
                <input
                  type="number"
                  placeholder="Cuối"
                  value={newElecCur}
                  onChange={(e) => setNewElecCur(Number(e.target.value))}
                  className="w-full text-xs p-1.5 bg-white border border-slate-300 rounded"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-blue-800">Chỉ số Nước (25.000đ/m³)</label>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="number"
                  placeholder="Đầu"
                  value={newWaterPrev}
                  onChange={(e) => setNewWaterPrev(Number(e.target.value))}
                  className="w-full text-xs p-1.5 bg-white border border-slate-300 rounded"
                />
                <input
                  type="number"
                  placeholder="Cuối"
                  value={newWaterCur}
                  onChange={(e) => setNewWaterCur(Number(e.target.value))}
                  className="w-full text-xs p-1.5 bg-white border border-slate-300 rounded"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setIsNewInvoiceOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="sm" className="bg-[#e03c31] font-bold">
              Tạo hóa đơn & Sinh VietQR
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
