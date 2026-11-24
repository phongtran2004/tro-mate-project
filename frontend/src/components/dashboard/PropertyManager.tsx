"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Building2,
  Home,
  Plus,
  Edit,
  Trash2,
  Users,
  Zap,
  Droplet,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Phone,
  Search,
  DollarSign,
  UserCheck,
  UserX,
  Filter,
  Check,
  CreditCard,
  Send,
  FileText,
  UserPlus,
  Bike,
  Shield,
  UserMinus,
  IdCard,
  Layers,
  Sparkles,
  MapPin,
  TrendingUp,
  FileSpreadsheet,
  Settings,
  X,
} from "lucide-react";
import { ExperimentalNotice } from "@/components/common/ExperimentalNotice";
import { FEATURES } from "@/lib/featureFlags";
import { useProperty } from "@/context/PropertyContext";
import { useInvoice } from "@/context/InvoiceContext";
import {
  RentalProperty,
  RoomUnit,
  RoomUnitStatus,
  TenantInfo,
  ResidentMember,
  UtilityIndex,
} from "@/types/property";
import { formatCurrency, formatDeposit, formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { toast } from "sonner";

export function PropertyManager() {
  const {
    properties,
    selectedProperty,
    setSelectedProperty,
    updateProperty,
    deleteProperty,
    updateRoomUnit,
    deleteRoomUnit,
    assignTenant,
    removeTenant,
    addRoommateToRoom,
    updateRoommateInRoom,
    removeRoommateFromRoom,
    updateTenantInfo,
    addUtilityRecord,
    createPropertyRemote,
    createRoomRemote,
    updateRoomRemote,
  } = useProperty();
  const [isSavingProperty, setIsSavingProperty] = useState(false);

  const { createInvoice } = useInvoice();

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<RoomUnitStatus | "ALL">("ALL");

  // Modals
  const [isAddPropModalOpen, setIsAddPropModalOpen] = useState(false);
  const [isAddRoomModalOpen, setIsAddRoomModalOpen] = useState(false);
  const [isEditRoomModalOpen, setIsEditRoomModalOpen] = useState(false);
  const [isTenantModalOpen, setIsTenantModalOpen] = useState(false);
  const [isManageMembersModalOpen, setIsManageMembersModalOpen] = useState(false);
  const [isUtilityModalOpen, setIsUtilityModalOpen] = useState(false);
  const [activeRoom, setActiveRoom] = useState<RoomUnit | null>(null);

  // Add Property State
  const [propName, setPropName] = useState("");
  const [propAddress, setPropAddress] = useState("");
  const [propProvince, setPropProvince] = useState("TP. Hồ Chí Minh");
  const [propDistrict, setPropDistrict] = useState("Quận Tân Phú");
  const [propWard, setPropWard] = useState("Phường Tây Thạnh");
  const [propElectricityRate, setPropElectricityRate] = useState(3500);
  const [propWaterRate, setPropWaterRate] = useState(80000);

  // Add Room State
  const [roomNumber, setRoomNumber] = useState("");
  const [roomFloor, setRoomFloor] = useState(1);
  const [roomArea, setRoomArea] = useState(25);
  const [roomBasePrice, setRoomBasePrice] = useState(3500000);

  // Edit Room State
  const [editRoomNumber, setEditRoomNumber] = useState("");
  const [editRoomFloor, setEditRoomFloor] = useState(1);
  const [editRoomArea, setEditRoomArea] = useState(25);
  const [editRoomBasePrice, setEditRoomBasePrice] = useState(3500000);
  const [editRoomDeposit, setEditRoomDeposit] = useState(3500000);

  // Assign / Edit Tenant State
  const [tenantName, setTenantName] = useState("");
  const [tenantPhone, setTenantPhone] = useState("");
  const [tenantIdCard, setTenantIdCard] = useState("");
  const [tenantVehiclePlate, setTenantVehiclePlate] = useState("");
  const [tenantStartDate, setTenantStartDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [tenantDeposit, setTenantDeposit] = useState(3500000);
  const [initialRoommates, setInitialRoommates] = useState<ResidentMember[]>([]);

  // Edit Main Tenant Inline State
  const [isEditingMainTenant, setIsEditingMainTenant] = useState(false);
  const [editMainName, setEditMainName] = useState("");
  const [editMainPhone, setEditMainPhone] = useState("");
  const [editMainIdCard, setEditMainIdCard] = useState("");
  const [editMainVehicle, setEditMainVehicle] = useState("");
  const [editMainStartDate, setEditMainStartDate] = useState("");
  const [editMainDeposit, setEditMainDeposit] = useState(0);

  // Manage Members State (Add / Edit Roommate)
  const [editingRoommateId, setEditingRoommateId] = useState<string | null>(null);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberPhone, setNewMemberPhone] = useState("");
  const [newMemberIdCard, setNewMemberIdCard] = useState("");
  const [newMemberVehicle, setNewMemberVehicle] = useState("");
  const [newMemberJoinDate, setNewMemberJoinDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [newMemberRelation, setNewMemberRelation] = useState("Bạn cùng phòng");

  // Utility State
  const [utilityMonth, setUtilityMonth] = useState("2026-08");
  const [elecStart, setElecStart] = useState(100);
  const [elecEnd, setElecEnd] = useState(150);
  const [waterStart, setWaterStart] = useState(10);
  const [waterEnd, setWaterEnd] = useState(15);
  const [autoGenerateInvoice, setAutoGenerateInvoice] = useState(true);

  // UC12: thêm dãy trọ, thêm và cập nhật phòng được lưu xuống máy chủ
  const handleAddPropertySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propName.trim() || !propAddress.trim()) {
      toast.error("Vui lòng nhập tên và địa chỉ dãy trọ!");
      return;
    }
    if (isSavingProperty) return;
    setIsSavingProperty(true);
    const newP = await createPropertyRemote({
      name: propName,
      address: propAddress,
      province: propProvince,
      district: propDistrict,
      ward: propWard,
    });
    setIsSavingProperty(false);
    if (!newP) return;
    toast.success(`Đã thêm dãy trọ: ${newP.name}`);
    setIsAddPropModalOpen(false);
    setPropName("");
    setPropAddress("");
  };

  const handleAddRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProperty || !roomNumber.trim()) {
      toast.error("Vui lòng nhập số/mã phòng!");
      return;
    }
    if (isSavingProperty) return;
    setIsSavingProperty(true);
    const ok = await createRoomRemote(selectedProperty.id, {
      roomNumber,
      floor: roomFloor,
      area: roomArea,
    });
    setIsSavingProperty(false);
    if (!ok) return;

    toast.success(`Đã thêm phòng ${roomNumber} vào ${selectedProperty.name}`);
    setIsAddRoomModalOpen(false);
    setRoomNumber("");
  };

  const handleEditRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProperty || !activeRoom) return;
    if (isSavingProperty) return;
    setIsSavingProperty(true);
    const ok = await updateRoomRemote(activeRoom.id, {
      roomNumber: editRoomNumber,
      floor: editRoomFloor,
      area: editRoomArea,
    });
    setIsSavingProperty(false);
    if (!ok) return;
    // giá thuê, tiền cọc thuộc về tin đăng; giữ cho phần quản lý hóa đơn trên trang
    updateRoomUnit(selectedProperty.id, activeRoom.id, {
      basePrice: editRoomBasePrice,
      depositRequired: editRoomDeposit,
    });

    toast.success(`Đã cập nhật thông tin phòng ${editRoomNumber}!`);
    setIsEditRoomModalOpen(false);
  };

  const handleAssignTenantSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProperty || !activeRoom || !tenantName || !tenantPhone) {
      toast.error("Vui lòng điền tên và số điện thoại người đại diện!");
      return;
    }
    const newTenant: TenantInfo = {
      id: `tenant-${Date.now()}`,
      fullName: tenantName,
      phone: tenantPhone,
      idCardNumber: tenantIdCard,
      vehiclePlate: tenantVehiclePlate,
      startDate: tenantStartDate,
      depositAmount: tenantDeposit,
      monthlyRent: activeRoom.basePrice,
      numberOfResidents: 1 + initialRoommates.length,
      roommates: initialRoommates,
    };
    assignTenant(selectedProperty.id, activeRoom.id, newTenant);
    toast.success(
      `Đã bàn giao phòng ${activeRoom.roomNumber} cho ${tenantName} thành công!`
    );
    setIsTenantModalOpen(false);
    setTenantName("");
    setTenantPhone("");
    setTenantIdCard("");
    setTenantVehiclePlate("");
    setInitialRoommates([]);
  };

  // Mở modal cư dân và nạp dữ liệu chủ HĐ
  const handleOpenManageMembersModal = (room: RoomUnit) => {
    setActiveRoom(room);
    if (room.currentTenant) {
      setEditMainName(room.currentTenant.fullName);
      setEditMainPhone(room.currentTenant.phone);
      setEditMainIdCard(room.currentTenant.idCardNumber || "");
      setEditMainVehicle(room.currentTenant.vehiclePlate || "");
      setEditMainStartDate(room.currentTenant.startDate || "");
      setEditMainDeposit(room.currentTenant.depositAmount || 0);
    }
    setIsEditingMainTenant(false);
    setEditingRoommateId(null);
    setNewMemberName("");
    setNewMemberPhone("");
    setNewMemberIdCard("");
    setNewMemberVehicle("");
    setIsManageMembersModalOpen(true);
  };

  // Lưu thông tin sửa đổi của Chủ HĐ
  const handleSaveMainTenant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProperty || !activeRoom) return;
    if (!editMainName.trim() || !editMainPhone.trim()) {
      toast.error("Vui lòng nhập đầy đủ tên và SĐT người đại diện!");
      return;
    }

    updateTenantInfo(selectedProperty.id, activeRoom.id, {
      fullName: editMainName.trim(),
      phone: editMainPhone.trim(),
      idCardNumber: editMainIdCard.trim(),
      vehiclePlate: editMainVehicle.trim(),
      startDate: editMainStartDate,
      depositAmount: editMainDeposit,
    });

    setIsEditingMainTenant(false);

    const updatedProp = properties.find((p) => p.id === selectedProperty.id);
    const updatedRoom = updatedProp?.rooms.find((r) => r.id === activeRoom.id);
    if (updatedRoom) setActiveRoom(updatedRoom);
  };

  // Thêm hoặc Cập nhật Bạn cùng phòng
  const handleSaveRoommateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProperty || !activeRoom) return;
    if (!newMemberName.trim()) {
      toast.error("Vui lòng nhập họ tên bạn cùng phòng!");
      return;
    }

    if (editingRoommateId) {
      // Cập nhật bạn cùng phòng đã có
      updateRoommateInRoom(selectedProperty.id, activeRoom.id, editingRoommateId, {
        fullName: newMemberName.trim(),
        phone: newMemberPhone.trim(),
        idCardNumber: newMemberIdCard.trim(),
        vehiclePlate: newMemberVehicle.trim(),
      });
      setEditingRoommateId(null);
    } else {
      // Thêm bạn mới
      addRoommateToRoom(selectedProperty.id, activeRoom.id, {
        fullName: newMemberName.trim(),
        phone: newMemberPhone.trim(),
        idCardNumber: newMemberIdCard.trim(),
        vehiclePlate: newMemberVehicle.trim(),
        joinDate: newMemberJoinDate,
        relationship: newMemberRelation,
      });
    }

    setNewMemberName("");
    setNewMemberPhone("");
    setNewMemberIdCard("");
    setNewMemberVehicle("");

    const updatedProp = properties.find((p) => p.id === selectedProperty.id);
    const updatedRoom = updatedProp?.rooms.find((r) => r.id === activeRoom.id);
    if (updatedRoom) setActiveRoom(updatedRoom);
  };

  const handleStartEditRoommate = (mate: ResidentMember) => {
    setEditingRoommateId(mate.id);
    setNewMemberName(mate.fullName);
    setNewMemberPhone(mate.phone || "");
    setNewMemberIdCard(mate.idCardNumber || "");
    setNewMemberVehicle(mate.vehiclePlate || "");
  };

  const handleCancelEditRoommate = () => {
    setEditingRoommateId(null);
    setNewMemberName("");
    setNewMemberPhone("");
    setNewMemberIdCard("");
    setNewMemberVehicle("");
  };

  const handleRemoveMemberFromOccupiedRoom = (memberId: string) => {
    if (!selectedProperty || !activeRoom) return;
    removeRoommateFromRoom(selectedProperty.id, activeRoom.id, memberId);

    const updatedProp = properties.find((p) => p.id === selectedProperty.id);
    const updatedRoom = updatedProp?.rooms.find((r) => r.id === activeRoom.id);
    if (updatedRoom) setActiveRoom(updatedRoom);
  };

  const handleUtilitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProperty || !activeRoom) return;

    const elecUsed = Math.max(0, elecEnd - elecStart);
    const waterUsed = Math.max(0, waterEnd - waterStart);
    const elecMoney = elecUsed * selectedProperty.electricityRatePerUnit;
    const waterMoney = waterUsed * 25000;
    const totalAmount =
      elecMoney +
      waterMoney +
      selectedProperty.defaultInternetFee +
      selectedProperty.defaultServiceFee;

    const newRec: UtilityIndex = {
      month: utilityMonth,
      electricityStart: elecStart,
      electricityEnd: elecEnd,
      waterStart,
      waterEnd,
      totalAmount,
      isPaid: false,
    };

    addUtilityRecord(selectedProperty.id, activeRoom.id, newRec);

    if (autoGenerateInvoice && activeRoom.currentTenant) {
      createInvoice({
        propertyName: selectedProperty.name,
        roomNumber: activeRoom.roomNumber,
        tenantName: activeRoom.currentTenant.fullName,
        tenantPhone: activeRoom.currentTenant.phone,
        monthYear: utilityMonth.split("-").reverse().join("/"),
        dueDate: `${utilityMonth}-05`,
        roomRent: activeRoom.basePrice,
        electricity: {
          previous: elecStart,
          current: elecEnd,
          unitPrice: selectedProperty.electricityRatePerUnit,
          total: elecMoney,
        },
        water: {
          previous: waterStart,
          current: waterEnd,
          unitPrice: 25000,
          total: waterMoney,
        },
        internetFee: selectedProperty.defaultInternetFee,
        serviceFee: selectedProperty.defaultServiceFee,
        totalAmount: activeRoom.basePrice + totalAmount,
      });

      toast.success(
        `Đã tự động tạo Hóa đơn tháng ${utilityMonth} cho ${activeRoom.roomNumber} trong mục Doanh thu!`
      );
    } else {
      toast.success(
        `Đã ghi nhận chỉ số điện nước tháng ${utilityMonth} cho ${activeRoom.roomNumber}`
      );
    }

    setIsUtilityModalOpen(false);
  };

  // Filter rooms
  const currentPropertyRooms = selectedProperty?.rooms || [];
  const filteredRooms = currentPropertyRooms.filter((room) => {
    const matchesStatus = statusFilter === "ALL" || room.status === statusFilter;
    const matchesSearch =
      !searchQuery ||
      room.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (room.currentTenant?.fullName &&
        room.currentTenant.fullName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (room.currentTenant?.phone && room.currentTenant.phone.includes(searchQuery));
    return matchesStatus && matchesSearch;
  });

  const totalRoomsCount = currentPropertyRooms.length;
  const occupiedRoomsCount = currentPropertyRooms.filter((r) => r.status === "OCCUPIED").length;
  const vacantRoomsCount = currentPropertyRooms.filter((r) => r.status === "VACANT").length;

  // Group rooms by Floor
  const floors = Array.from(
    new Set(filteredRooms.map((r) => r.floor))
  ).sort((a, b) => a - b);

  // Render Sơ đồ ô phòng
  const renderRoomCard = (room: RoomUnit) => {
    // Khi chưa mở phần quản lý người thuê, mọi phòng chỉ hiển thị như một phòng trong danh mục.
    const tenantTools = FEATURES.tenantManagement;
    const isOccupied = tenantTools && room.status === "OCCUPIED";
    const tenant = room.currentTenant;
    const roommates = tenant?.roommates || [];
    const totalResidents = tenant ? 1 + roommates.length : 0;

    return (
      <div
        key={room.id}
        className={`bg-white rounded-xl border transition-all flex flex-col justify-between gap-3 ${
          isOccupied
            ? "border-slate-300/80 hover:border-emerald-500"
            : "border-amber-300/80 bg-amber-50/20 hover:border-amber-500"
        }`}
      >
        {/* Header Ô Phòng */}
        <div className="p-3.5 pb-0 space-y-2.5">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-slate-900 tracking-tight">
                {room.roomNumber}
              </span>
              <span className="text-xs text-slate-400 font-semibold">({room.area}m²)</span>
            </div>

            {tenantTools ? (
              <span
                className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                  isOccupied
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-amber-50 text-amber-800 border border-amber-200"
                }`}
              >
                {isOccupied ? "ĐANG THUÊ" : "CÒN TRỐNG"}
              </span>
            ) : (
              <span className="text-[11px] font-semibold text-slate-500">Tầng {room.floor}</span>
            )}
          </div>

          {/* Giá thuê */}
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-bold text-[#e03c31]">
              {formatPrice(room.basePrice)}
            </span>
            <span className="text-[11px] text-slate-400">/ tháng</span>
          </div>

          {/* Chi Tiết Cư Dân & Người Đại Diện */}
          {isOccupied && tenant ? (
            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200/80 text-xs space-y-2">
              {/* Người đại diện phòng */}
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 flex items-center gap-1">
                    <Shield className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span className="truncate">{tenant.fullName}</span>
                  </span>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/70 px-1.5 py-0.2 rounded shrink-0">
                    {totalResidents} người ở
                  </span>
                </div>
                <div className="text-slate-500 text-[11px] mt-0.5 flex items-center justify-between">
                  <span>SĐT: <strong className="text-slate-700">{tenant.phone}</strong></span>
                  {tenant.depositAmount && (
                    <span>Cọc: <strong className="text-slate-700">{formatDeposit(tenant.depositAmount)}</strong></span>
                  )}
                </div>
              </div>

              {/* Danh sách người ở cùng (Bỏ nút +Thêm/Sửa theo yêu cầu 2) */}
              <div className="pt-1.5 border-t border-slate-200 space-y-1">
                <span className="text-slate-500 font-semibold text-[11px] block">
                  Người ở cùng ({roommates.length}):
                </span>

                {roommates.length > 0 ? (
                  <div className="space-y-0.5 max-h-16 overflow-y-auto pr-1">
                    {roommates.map((mate, idx) => (
                      <div key={mate.id} className="text-[11px] text-slate-700 flex items-center justify-between">
                        <span className="truncate">
                          {idx + 1}. {mate.fullName} {mate.phone ? `(${mate.phone})` : ""}
                        </span>
                        {mate.vehiclePlate && (
                          <span className="text-[10px] text-slate-400 font-mono shrink-0 ml-1">
                            Xe: {mate.vehiclePlate}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[10px] text-slate-400 italic">Chưa có bạn cùng phòng</p>
                )}
              </div>
            </div>
          ) : tenantTools ? (
            <div className="bg-amber-50/40 p-3 rounded-lg border border-dashed border-amber-200 text-center text-xs text-amber-800 font-medium">
              Phòng trống · Sẵn sàng bàn giao
            </div>
          ) : null}
        </div>

        {/* Chân Ô Phòng: Nút Thao Tác Trực Quan */}
        <div className="p-3.5 pt-2 border-t border-slate-100 flex items-center gap-1.5 flex-wrap">
          {isOccupied ? (
            <>
              <button
                onClick={() => {
                  setActiveRoom(room);
                  setIsUtilityModalOpen(true);
                }}
                className="flex-1 py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer"
                title="Ghi chỉ số điện nước"
              >
                <Zap className="w-3.5 h-3.5 text-amber-300" />
                <span>Điện nước</span>
              </button>

              <button
                onClick={() => handleOpenManageMembersModal(room)}
                className="py-1.5 px-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-bold transition-colors border border-blue-200 flex items-center gap-1 cursor-pointer"
                title="Quản lý & Cập nhật người ở"
              >
                <Users className="w-3.5 h-3.5 text-blue-600" />
                <span>Người ở</span>
              </button>

              <button
                onClick={() => {
                  if (selectedProperty && confirm(`Bạn có chắc chắn muốn làm thủ tục trả phòng ${room.roomNumber}?`)) {
                    removeTenant(selectedProperty.id, room.id);
                    toast.info(`Đã thanh lý trả phòng ${room.roomNumber}`);
                  }
                }}
                className="py-1.5 px-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                title="Trả phòng"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>Trả phòng</span>
              </button>
            </>
          ) : (
            <>
              {tenantTools && (
              <button
                onClick={() => {
                  setActiveRoom(room);
                  setTenantDeposit(room.depositRequired || room.basePrice);
                  setInitialRoommates([]);
                  setIsTenantModalOpen(true);
                }}
                className="flex-1 py-1.5 px-2 bg-[#00897b] hover:bg-[#00796b] text-white rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Cho thuê</span>
              </button>
              )}

              {/* Nút sửa phòng chỉ có icon theo yêu cầu 1 */}
              <button
                onClick={() => {
                  setActiveRoom(room);
                  setEditRoomNumber(room.roomNumber);
                  setEditRoomFloor(room.floor);
                  setEditRoomArea(room.area);
                  setEditRoomBasePrice(room.basePrice);
                  setEditRoomDeposit(room.depositRequired || room.basePrice);
                  setIsEditRoomModalOpen(true);
                }}
                className={`p-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-slate-900 rounded-lg text-xs transition-colors cursor-pointer ${
                  tenantTools ? "" : "flex flex-1 items-center justify-center gap-1.5 font-semibold"
                }`}
                title="Sửa thông tin phòng"
              >
                <Edit className="w-3.5 h-3.5" />
                {!tenantTools && <span>Sửa thông tin</span>}
              </button>

              {tenantTools && (
              <button
                onClick={() => {
                  if (selectedProperty && confirm(`Bạn có chắc muốn xóa phòng ${room.roomNumber}?`)) {
                    deleteRoomUnit(selectedProperty.id, room.id);
                    toast.success(`Đã xóa phòng ${room.roomNumber}`);
                  }
                }}
                className="p-2 rounded-lg border border-slate-200 hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                title="Xóa phòng"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* 1. Header Tiêu đề & Các Nút Hành Động (Đồng bộ chuẩn Quản lý tin đăng) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Quản lý dãy trọ & phòng
        </h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsAddPropModalOpen(true)}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#e03c31] px-3 py-2 rounded-lg border border-slate-200 bg-white transition-colors cursor-pointer"
          >
            <Building2 className="w-4 h-4 text-slate-500" />
            <span>Thêm dãy trọ</span>
          </button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setRoomNumber("");
              setIsAddRoomModalOpen(true);
            }}
            className="bg-[#e03c31] hover:bg-[#c82b21] text-white font-bold text-xs"
          >
            <Plus className="w-4 h-4 mr-1" /> Thêm phòng mới
          </Button>
        </div>
      </div>

      {FEATURES.tenantManagement && (
        <ExperimentalNotice>
          Dãy trọ và phòng được lưu trên hệ thống. Riêng thông tin người thuê, chỉ số điện nước, trả
          phòng và xóa phòng hiện chỉ lưu tạm trong phiên làm việc này và sẽ mất khi tải lại trang.
        </ExperimentalNotice>
      )}

      {/* 2. Sơ Đồ Chọn Cơ Sở Dạng Các Ô Card Trực Quan */}
      <div className="space-y-1.5">
        <span className="text-xs font-bold text-slate-600 block">Sơ đồ các cơ sở / dãy trọ:</span>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {properties.map((prop) => {
            const isSelected = selectedProperty?.id === prop.id;
            const propOccupied = prop.rooms.filter((r) => r.status === "OCCUPIED").length;
            const propVacant = prop.rooms.filter((r) => r.status === "VACANT").length;

            return (
              <div
                key={prop.id}
                onClick={() => setSelectedProperty(prop)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? "bg-red-50/40 border-[#e03c31] ring-1 ring-red-300"
                    : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/60"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected
                          ? "bg-[#e03c31] text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                        {prop.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {prop.address}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      isSelected
                        ? "bg-[#e03c31] text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {prop.rooms.length} phòng
                  </span>
                </div>

                <div className="mt-2.5 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                  {FEATURES.tenantManagement && (
                    <>
                      <span className="text-emerald-700 font-bold">● {propOccupied} đang thuê</span>
                      <span className="text-amber-800 font-bold">● {propVacant} còn trống</span>
                    </>
                  )}
                  <span className="text-slate-400">({prop.totalFloors} tầng)</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Search Bar + Tabs Lọc Trạng Thái */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
        {/* Search Input */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={FEATURES.tenantManagement ? "Tìm theo số phòng, tên người ở..." : "Tìm theo số phòng..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white text-xs sm:text-sm rounded-lg border border-slate-300 focus:border-[#e03c31] focus:ring-1 focus:ring-red-200 outline-none"
          />
        </div>

        {/* Status Tabs Bar */}
        <div className={`${FEATURES.tenantManagement ? "flex" : "hidden"} items-center gap-1.5 overflow-x-auto w-full sm:w-auto text-xs pb-1 sm:pb-0`}>
          {[
            { id: "ALL", label: "Tất cả phòng", count: totalRoomsCount },
            { id: "OCCUPIED", label: "Đang thuê", count: occupiedRoomsCount },
            { id: "VACANT", label: "Còn trống", count: vacantRoomsCount },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setStatusFilter(t.id as any)}
              className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === t.id
                  ? "bg-[#00897b] text-white font-bold"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.label} ({t.count})
            </button>
          ))}
        </div>
      </div>

      {/* 4. SƠ ĐỒ PHÒNG THEO TẦNG */}
      <div className="space-y-3.5">
        {filteredRooms.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-xl border border-slate-200 text-slate-400">
            <Home className="w-12 h-12 mx-auto mb-2 text-slate-300" />
            <p className="font-bold text-sm text-slate-600">Không có phòng nào trong danh mục này</p>
            <p className="text-xs text-slate-400 mt-1">Hãy bấm "Thêm phòng mới" để bắt đầu thiết lập</p>
          </div>
        ) : (
          floors.map((floorNum) => {
            const floorRooms = filteredRooms.filter((r) => r.floor === floorNum);
            const floorOccupied = floorRooms.filter((r) => r.status === "OCCUPIED").length;
            const floorVacant = floorRooms.filter((r) => r.status === "VACANT").length;

            return (
              <div
                key={floorNum}
                className="bg-slate-50/80 rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3"
              >
                {/* Floor Header Bar */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-[#00897b] text-white text-[11px] font-bold flex items-center justify-center">
                      {floorNum}
                    </span>
                    <h3 className="font-bold text-sm text-slate-900 tracking-tight">
                      TẦNG {floorNum}
                    </h3>
                    <span className="text-xs text-slate-400">
                      ({floorRooms.length} phòng)
                    </span>
                  </div>

                  <div className={`${FEATURES.tenantManagement ? "flex" : "hidden"} items-center gap-2 text-xs`}>
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[11px]">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                      {floorOccupied} đang thuê
                    </span>
                    <span className="inline-flex items-center gap-1 text-amber-800 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200 text-[11px]">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
                      {floorVacant} trống
                    </span>
                  </div>
                </div>

                {/* Sơ Đồ Lưới Các Ô Phòng Của Tầng Này */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {floorRooms.map((room) => renderRoomCard(room))}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* MODALS */}

      {/* Modal 1: Thêm Dãy Trọ Mới */}
      <Modal
        isOpen={isAddPropModalOpen}
        onClose={() => setIsAddPropModalOpen(false)}
        title="Thêm Dãy Trọ / Tòa Nhà Mới"
        maxWidth="md"
      >
        <form onSubmit={handleAddPropertySubmit} className="space-y-4">
          <Input
            label="Tên dãy trọ / tòa nhà *"
            value={propName}
            onChange={(e) => setPropName(e.target.value)}
            placeholder="VD: Trọ Xanh ĐH Tôn Đức Thắng - CS1"
            required
          />
          <Input
            label="Địa chỉ đường *"
            value={propAddress}
            onChange={(e) => setPropAddress(e.target.value)}
            placeholder="VD: 19 Nguyễn Hữu Thọ"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Quận / Huyện"
              value={propDistrict}
              onChange={(e) => setPropDistrict(e.target.value)}
            />
            <Input
              label="Tỉnh / Thành phố"
              value={propProvince}
              onChange={(e) => setPropProvince(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Đơn giá điện (VNĐ/kWh)"
              type="number"
              value={propElectricityRate}
              onChange={(e) => setPropElectricityRate(Number(e.target.value))}
            />
            <Input
              label="Đơn giá nước (VNĐ/người hoặc m3)"
              type="number"
              value={propWaterRate}
              onChange={(e) => setPropWaterRate(Number(e.target.value))}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setIsAddPropModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="sm" className="bg-[#e03c31]">
              Lưu dãy trọ
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal 2: Thêm Phòng Mới */}
      <Modal
        isOpen={isAddRoomModalOpen}
        onClose={() => setIsAddRoomModalOpen(false)}
        title={`Thêm Phòng Mới - ${selectedProperty?.name}`}
        maxWidth="sm"
      >
        <form onSubmit={handleAddRoomSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Số / Mã phòng *"
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              placeholder="VD: P.101"
              required
            />
            <Input
              label="Tầng *"
              type="number"
              value={roomFloor}
              onChange={(e) => setRoomFloor(Number(e.target.value))}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Diện tích (m²)"
              type="number"
              value={roomArea}
              onChange={(e) => setRoomArea(Number(e.target.value))}
            />
            <Input
              label="Giá thuê (VNĐ) *"
              type="number"
              value={roomBasePrice}
              onChange={(e) => setRoomBasePrice(Number(e.target.value))}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setIsAddRoomModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="sm" className="bg-[#e03c31]">
              Tạo phòng
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal 3: Sửa Phòng */}
      <Modal
        isOpen={isEditRoomModalOpen}
        onClose={() => setIsEditRoomModalOpen(false)}
        title={`Cập Nhật Thông Tin Phòng ${editRoomNumber}`}
        maxWidth="sm"
      >
        <form onSubmit={handleEditRoomSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Số / Mã phòng *"
              value={editRoomNumber}
              onChange={(e) => setEditRoomNumber(e.target.value)}
              required
            />
            <Input
              label="Tầng"
              type="number"
              value={editRoomFloor}
              onChange={(e) => setEditRoomFloor(Number(e.target.value))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Diện tích (m²)"
              type="number"
              value={editRoomArea}
              onChange={(e) => setEditRoomArea(Number(e.target.value))}
            />
            <Input
              label="Giá thuê (VNĐ)"
              type="number"
              value={editRoomBasePrice}
              onChange={(e) => setEditRoomBasePrice(Number(e.target.value))}
            />
          </div>
          <Input
            label="Tiền cọc yêu cầu (VNĐ)"
            type="number"
            value={editRoomDeposit}
            onChange={(e) => setEditRoomDeposit(Number(e.target.value))}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setIsEditRoomModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="sm" className="bg-[#e03c31]">
              Lưu thay đổi
            </Button>
          </div>
        </form>
      </Modal>

      {FEATURES.tenantManagement && (
      <>
      {/* Modal 4: Cho Thuê Phòng */}
      <Modal
        isOpen={isTenantModalOpen}
        onClose={() => setIsTenantModalOpen(false)}
        title={`Bàn Giao & Cho Thuê Phòng ${activeRoom?.roomNumber}`}
        maxWidth="md"
      >
        <form onSubmit={handleAssignTenantSubmit} className="space-y-4">
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
            <span className="text-xs font-bold text-slate-900 block">
              1. Người đại diện phòng (Nhận thông báo & hóa đơn Zalo):
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Họ tên người đại diện *"
                value={tenantName}
                onChange={(e) => setTenantName(e.target.value)}
                placeholder="VD: Nguyễn Văn Nam"
                required
              />
              <Input
                label="Số điện thoại nhận Zalo *"
                value={tenantPhone}
                onChange={(e) => setTenantPhone(e.target.value)}
                placeholder="VD: 0987654321"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Số CCCD / CMND"
                value={tenantIdCard}
                onChange={(e) => setTenantIdCard(e.target.value)}
                placeholder="VD: 079201009876"
              />
              <Input
                label="Biển số xe máy"
                value={tenantVehiclePlate}
                onChange={(e) => setTenantVehiclePlate(e.target.value)}
                placeholder="VD: 59-P1 888.88"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Ngày bắt đầu thuê"
                type="date"
                value={tenantStartDate}
                onChange={(e) => setTenantStartDate(e.target.value)}
              />
              <Input
                label="Tiền cọc giữ phòng (VNĐ)"
                type="number"
                value={tenantDeposit}
                onChange={(e) => setTenantDeposit(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setIsTenantModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="sm" className="bg-emerald-600 text-white font-bold">
              Xác nhận cho thuê & Bàn giao phòng
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal 5: Quản Lý & Chỉnh Sửa Cư Dân & Người Đại Diện */}
      <Modal
        isOpen={isManageMembersModalOpen}
        onClose={() => setIsManageMembersModalOpen(false)}
        title={`Quản Lý Cư Dân & Thông Tin Thuê - Phòng ${activeRoom?.roomNumber}`}
        maxWidth="md"
      >
        {activeRoom && activeRoom.currentTenant && (
          <div className="space-y-4">
            {/* 1. Thông tin & Chỉnh sửa Người đại diện phòng */}
            <div className="p-3.5 bg-blue-50/60 rounded-xl border border-blue-200 text-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-blue-950 flex items-center gap-1.5 text-sm">
                  <Shield className="w-4 h-4 text-blue-600" />
                  Đại diện phòng: {activeRoom.currentTenant.fullName}
                </span>

                <button
                  onClick={() => setIsEditingMainTenant(!isEditingMainTenant)}
                  className="px-2 py-1 bg-white border border-blue-300 text-blue-700 hover:bg-blue-100 rounded-md font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Edit className="w-3 h-3" />
                  <span>{isEditingMainTenant ? "Hủy sửa HĐ" : "Sửa thông tin HĐ"}</span>
                </button>
              </div>

              {isEditingMainTenant ? (
                /* Form sửa người đại diện */
                <form onSubmit={handleSaveMainTenant} className="space-y-2.5 pt-2 border-t border-blue-200">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input
                      label="Họ tên đại diện *"
                      value={editMainName}
                      onChange={(e) => setEditMainName(e.target.value)}
                      required
                    />
                    <Input
                      label="Số điện thoại nhận Zalo *"
                      value={editMainPhone}
                      onChange={(e) => setEditMainPhone(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input
                      label="Số CCCD / CMND"
                      value={editMainIdCard}
                      onChange={(e) => setEditMainIdCard(e.target.value)}
                    />
                    <Input
                      label="Biển số xe máy"
                      value={editMainVehicle}
                      onChange={(e) => setEditMainVehicle(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input
                      label="Ngày bắt đầu ở"
                      type="date"
                      value={editMainStartDate}
                      onChange={(e) => setEditMainStartDate(e.target.value)}
                    />
                    <Input
                      label="Tiền cọc giữ phòng (VNĐ)"
                      type="number"
                      value={editMainDeposit}
                      onChange={(e) => setEditMainDeposit(Number(e.target.value))}
                    />
                  </div>

                  <div className="flex justify-end gap-1.5 pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setIsEditingMainTenant(false)}
                      className="text-xs h-7"
                    >
                      Hủy
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold h-7"
                    >
                      Lưu thông tin HĐ
                    </Button>
                  </div>
                </form>
              ) : (
                /* Chi tiết hiển thị tĩnh */
                <div className="space-y-1 pt-1 border-t border-blue-200/60">
                  <div className="flex items-center justify-between text-slate-700">
                    <span>SĐT: <strong>{activeRoom.currentTenant.phone}</strong></span>
                    <span>Cọc: <strong>{formatDeposit(activeRoom.currentTenant.depositAmount || 0)}</strong></span>
                  </div>
                  <div className="flex items-center justify-between text-slate-500 text-[11px]">
                    <span>CCCD: {activeRoom.currentTenant.idCardNumber || "Chưa ghi"}</span>
                    <span>Xe: {activeRoom.currentTenant.vehiclePlate || "Chưa ghi"}</span>
                    <span>Ngày vào: {activeRoom.currentTenant.startDate || "Chưa ghi"}</span>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Danh sách người ở cùng & Nút Sửa / Xóa từng bạn */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                <span>Danh sách bạn cùng phòng ({activeRoom.currentTenant.roommates?.length || 0}):</span>
                <span className="text-slate-500">Tổng cộng {1 + (activeRoom.currentTenant.roommates?.length || 0)} người ở</span>
              </div>

              {activeRoom.currentTenant.roommates && activeRoom.currentTenant.roommates.length > 0 ? (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {activeRoom.currentTenant.roommates.map((mate, idx) => (
                    <div
                      key={mate.id}
                      className={`p-2.5 bg-white rounded-xl border text-xs flex items-center justify-between ${
                        editingRoommateId === mate.id
                          ? "border-emerald-500 ring-1 ring-emerald-300 bg-emerald-50/20"
                          : "border-slate-200"
                      }`}
                    >
                      <div>
                        <strong className="text-slate-900">{idx + 1}. {mate.fullName}</strong>
                        <div className="text-slate-500 text-[11px] mt-0.5 flex items-center gap-2">
                          {mate.phone && <span>SĐT: {mate.phone}</span>}
                          {mate.idCardNumber && <span>CCCD: {mate.idCardNumber}</span>}
                          {mate.vehiclePlate && <span>Xe: {mate.vehiclePlate}</span>}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleStartEditRoommate(mate)}
                          className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          title="Sửa bạn này"
                        >
                          <Edit className="w-3 h-3" />
                          <span>Sửa</span>
                        </button>

                        <button
                          onClick={() => handleRemoveMemberFromOccupiedRoom(mate.id)}
                          className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          title="Xóa bạn này"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Xóa</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic bg-slate-50 p-2.5 rounded-lg text-center">
                  Chưa có bạn cùng phòng nào được thêm vào.
                </p>
              )}
            </div>

            {/* 3. Form Thêm hoặc Chỉnh Sửa Bạn Cùng Phòng */}
            <form onSubmit={handleSaveRoommateSubmit} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">
                  {editingRoommateId ? "✏️ Chỉnh sửa thông tin bạn cùng phòng:" : "➕ Thêm bạn mới vào ở cùng phòng này:"}
                </span>
                {editingRoommateId && (
                  <button
                    type="button"
                    onClick={handleCancelEditRoommate}
                    className="text-xs text-slate-500 hover:underline cursor-pointer"
                  >
                    Hủy sửa
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <Input
                  label="Họ tên bạn cùng phòng *"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  placeholder="VD: Trần Thị Mai"
                  required
                />
                <Input
                  label="Số điện thoại"
                  value={newMemberPhone}
                  onChange={(e) => setNewMemberPhone(e.target.value)}
                  placeholder="VD: 0912345678"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <Input
                  label="Số CCCD (tạm trú)"
                  value={newMemberIdCard}
                  onChange={(e) => setNewMemberIdCard(e.target.value)}
                  placeholder="VD: 079301009876"
                />
                <Input
                  label="Biển số xe máy"
                  value={newMemberVehicle}
                  onChange={(e) => setNewMemberVehicle(e.target.value)}
                  placeholder="VD: 59-X1 999.99"
                />
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="bg-[#00897b] hover:bg-[#00796b] text-white text-xs font-bold"
                >
                  {editingRoommateId ? "Cập nhật thông tin bạn này" : "Thêm bạn này vào phòng"}
                </Button>
              </div>
            </form>

            <div className="flex justify-end pt-1">
              <Button variant="secondary" size="sm" onClick={() => setIsManageMembersModalOpen(false)}>
                Đóng
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal 6: Ghi Điện Nước & Sinh Hóa Đơn */}
      <Modal
        isOpen={isUtilityModalOpen}
        onClose={() => setIsUtilityModalOpen(false)}
        title={`Ghi Điện Nước - Phòng ${activeRoom?.roomNumber}`}
        maxWidth="md"
      >
        <form onSubmit={handleUtilitySubmit} className="space-y-4">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
            <p className="text-slate-800">
              Khách thuê: <strong>{activeRoom?.currentTenant?.fullName}</strong> ({activeRoom?.currentTenant?.phone})
            </p>
            <p className="text-slate-500 mt-0.5">
              Đơn giá điện: {selectedProperty?.electricityRatePerUnit}đ/kWh · Nước: 25.000đ/m³
            </p>
          </div>

          <Input
            label="Kỳ tính phí (Tháng/Năm)"
            type="month"
            value={utilityMonth}
            onChange={(e) => setUtilityMonth(e.target.value)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200 space-y-2">
              <span className="text-xs font-bold text-amber-900 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-amber-600" /> Chỉ số điện (kWh)
              </span>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  label="Chỉ số đầu"
                  type="number"
                  value={elecStart}
                  onChange={(e) => setElecStart(Number(e.target.value))}
                />
                <Input
                  label="Chỉ số cuối"
                  type="number"
                  value={elecEnd}
                  onChange={(e) => setElecEnd(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-200 space-y-2">
              <span className="text-xs font-bold text-blue-900 flex items-center gap-1">
                <Droplet className="w-3.5 h-3.5 text-blue-600" /> Chỉ số nước (m³)
              </span>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  label="Chỉ số đầu"
                  type="number"
                  value={waterStart}
                  onChange={(e) => setWaterStart(Number(e.target.value))}
                />
                <Input
                  label="Chỉ số cuối"
                  type="number"
                  value={waterEnd}
                  onChange={(e) => setWaterEnd(Number(e.target.value))}
                />
              </div>
            </div>
          </div>

          <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-emerald-950">
              <input
                type="checkbox"
                checked={autoGenerateInvoice}
                onChange={(e) => setAutoGenerateInvoice(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-emerald-500"
              />
              <span>Tự động sinh Hóa đơn thu tiền tháng này & Đẩy sang mục Doanh thu</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setIsUtilityModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="sm" className="bg-[#e03c31] font-bold">
              Lưu & Xuất Hóa Đơn
            </Button>
          </div>
        </form>
      </Modal>
      </>
      )}
    </div>
  );
}
