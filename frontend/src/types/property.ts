export type RoomUnitStatus = "VACANT" | "OCCUPIED" | "MAINTENANCE" | "RESERVED";

export interface ResidentMember {
  id: string;
  fullName: string;
  phone?: string;
  idCardNumber?: string; // CCCD để đăng ký tạm trú
  vehiclePlate?: string; // Biển số xe máy
  joinDate?: string;     // Ngày vào ở
  relationship?: string; // Bạn cùng phòng, Vợ/Chồng, Anh/Em...
}

export interface TenantInfo {
  id: string;
  fullName: string;          // Người đại diện thuê phòng & nhận Zalo hóa đơn
  phone: string;             // SĐT nhận Zalo
  idCardNumber?: string;     // CCCD người đại diện
  vehiclePlate?: string;     // Biển số xe người đại diện
  startDate: string;
  endDate?: string;
  depositAmount: number;
  monthlyRent: number;
  numberOfResidents: number; // Tổng số người (Người đại diện + Bạn cùng phòng)
  roommates?: ResidentMember[]; // Danh sách các thành viên ở cùng
}

export interface UtilityIndex {
  month: string; // YYYY-MM
  electricityStart: number;
  electricityEnd: number;
  waterStart: number;
  waterEnd: number;
  totalAmount: number;
  isPaid: boolean;
}

/** Tin đăng gần nhất của một phòng (nếu có). */
export interface RoomListingSummary {
  id: string;
  title: string;
  rentalPrice: number;
  deposit: number;
  status: string;
  vipTier?: string;
}

export interface RoomUnit {
  id: string;
  propertyId: string;
  roomNumber: string; // e.g. "Phòng 101", "Phòng 202"
  /** Số phòng như chủ trọ nhập ("101"), không có chữ "Phòng" phía trước. */
  code?: string;
  /** Tin đăng gần nhất của phòng; không có nghĩa là phòng chưa từng được đăng tin. */
  listing?: RoomListingSummary | null;
  floor: number;
  area: number; // m²
  basePrice: number;
  depositRequired: number;
  status: RoomUnitStatus;
  /** Ngày bắt đầu cho thuê, khi phòng đang có người thuê (status = OCCUPIED). */
  occupiedAt?: string | null;
  amenities: string[];
  currentTenant?: TenantInfo;
  utilityHistory?: UtilityIndex[];
  notes?: string;
}

export interface RentalProperty {
  id: string;
  name: string; // e.g. "Nhà trọ Lê Trọng Tấn", "Chung cư mini Tân Bình"
  address: string;
  province: string;
  district: string;
  ward: string;
  totalFloors: number;
  totalRooms: number;
  occupiedRoomsCount: number;
  vacantRoomsCount: number;
  rooms: RoomUnit[];
  electricityRatePerUnit: number; // VND/kWh
  waterRatePerUnit: number; // VND/m3 hoặc VND/người
  defaultInternetFee: number;
  defaultServiceFee: number;
  createdAt: string;
}
