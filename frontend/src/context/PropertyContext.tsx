"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import {
  RentalProperty,
  RoomUnit,
  RoomUnitStatus,
  TenantInfo,
  ResidentMember,
  UtilityIndex,
} from "@/types/property";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import {
  useGetMyPropertiesQuery,
  useCreatePropertyMutation,
  useCreateRoomMutation,
  useUpdateRoomMutation,
} from "@/store/api/propertyApi";
import { PROVINCES } from "@/lib/constants";

/** Thông tin nhà trọ được lưu xuống máy chủ khi thêm từ trang "Dãy trọ & phòng" (UC12). */
export interface NewPropertyInput {
  name: string;
  address: string;
  ward: string;
  district: string;
  province: string;
  latitude?: number;
  longitude?: number;
}

/** Thông tin phòng được lưu xuống máy chủ (giá thuê thuộc về tin đăng, không thuộc phòng). */
export interface RoomInput {
  roomNumber: string;
  floor: number;
  area: number;
}

/** Lỗi RTK Query trả về khi máy chủ từ chối yêu cầu. */
type ApiError = { status?: number | string; data?: { message?: string | string[] } };

const DUPLICATE_ROOM_MESSAGE = "Số phòng này đã tồn tại trong dãy trọ. Vui lòng nhập số phòng khác!";

/** Lấy thông báo lỗi từ phản hồi của máy chủ; `conflictMessage` dùng khi dữ liệu bị trùng (409). */
function apiErrorMessage(err: unknown, fallback: string, conflictMessage?: string): string {
  const e = (err ?? {}) as ApiError;
  if (e.status === 409 && conflictMessage) return conflictMessage;
  const m = e.data?.message;
  if (Array.isArray(m)) return m.join(", ");
  return m || fallback;
}

/** Bỏ tiền tố "Phòng " mà giao diện thêm vào khi hiển thị số phòng. */
const cleanRoomNumber = (value: string) => value.replace(/^Phòng\s+/i, "").trim();

interface PropertyContextType {
  properties: RentalProperty[];
  selectedProperty: RentalProperty | null;
  setSelectedProperty: (prop: RentalProperty | null) => void;
  isLoading: boolean;
  /** Không tải được danh sách dãy trọ từ máy chủ (khác với việc chưa có dãy trọ nào). */
  loadFailed: boolean;
  reloadProperties: () => void;
  addProperty: (
    propData: Omit<
      RentalProperty,
      "id" | "occupiedRoomsCount" | "vacantRoomsCount" | "rooms" | "createdAt"
    >
  ) => RentalProperty;
  updateProperty: (id: string, propData: Partial<RentalProperty>) => void;
  deleteProperty: (id: string) => void;
  addRoomUnit: (propertyId: string, roomData: Omit<RoomUnit, "id" | "propertyId">) => void;
  updateRoomUnit: (propertyId: string, roomId: string, roomData: Partial<RoomUnit>) => void;
  deleteRoomUnit: (propertyId: string, roomId: string) => void;
  updateRoomStatus: (propertyId: string, roomId: string, status: RoomUnitStatus) => void;
  assignTenant: (propertyId: string, roomId: string, tenant: TenantInfo) => void;
  removeTenant: (propertyId: string, roomId: string) => void;
  addRoommateToRoom: (propertyId: string, roomId: string, member: Omit<ResidentMember, "id">) => void;
  updateRoommateInRoom: (propertyId: string, roomId: string, roommateId: string, memberData: Partial<ResidentMember>) => void;
  removeRoommateFromRoom: (propertyId: string, roomId: string, roommateId: string) => void;
  updateTenantInfo: (propertyId: string, roomId: string, tenantData: Partial<TenantInfo>) => void;
  addUtilityRecord: (propertyId: string, roomId: string, utility: UtilityIndex) => void;
  /** Lưu nhà trọ mới xuống máy chủ; trả về nhà trọ đã tạo hoặc null nếu thất bại. */
  createPropertyRemote: (input: NewPropertyInput) => Promise<RentalProperty | null>;
  /** Lưu phòng mới xuống máy chủ; trả về true nếu thành công. */
  createRoomRemote: (propertyId: string, input: RoomInput) => Promise<boolean>;
  /** Cập nhật số phòng, tầng, diện tích xuống máy chủ; trả về true nếu thành công. */
  updateRoomRemote: (roomId: string, input: Partial<RoomInput>) => Promise<boolean>;
}

const PropertyContext = createContext<PropertyContextType | undefined>(undefined);

export function PropertyProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const { data: apiProperties, isLoading, isError, refetch } = useGetMyPropertiesQuery(undefined, {
    skip: !isAuthenticated,
  });
  const [createPropertyMutation] = useCreatePropertyMutation();
  const [createRoomMutation] = useCreateRoomMutation();
  const [updateRoomMutation] = useUpdateRoomMutation();

  const createPropertyRemote = async (input: NewPropertyInput): Promise<RentalProperty | null> => {
    if (!input.name.trim() || !input.address.trim()) {
      toast.error("Vui lòng nhập tên và địa chỉ dãy trọ!");
      return null;
    }
    // Chưa ghim vị trí: dùng tọa độ trung tâm tỉnh/thành để nhà trọ vẫn hiển thị đúng khu vực
    const center =
      PROVINCES.find((p) => p.name === input.province)?.coordinates || { lat: 10.7769, lng: 106.7009 };
    try {
      const created = await createPropertyMutation({
        name: input.name.trim(),
        address: input.address.trim(),
        ward: input.ward || "",
        district: input.district || "",
        province: input.province || "TP. Hồ Chí Minh",
        latitude: input.latitude ?? center.lat,
        longitude: input.longitude ?? center.lng,
      }).unwrap();
      setSelectedProperty(created);
      return created;
    } catch (err) {
      toast.error(apiErrorMessage(err, "Không thể lưu dãy trọ. Vui lòng thử lại!"));
      return null;
    }
  };

  const createRoomRemote = async (propertyId: string, input: RoomInput): Promise<boolean> => {
    const roomNumber = cleanRoomNumber(input.roomNumber);
    if (!roomNumber) {
      toast.error("Vui lòng nhập số/mã phòng!");
      return false;
    }
    try {
      await createRoomMutation({
        propertyId,
        body: {
          roomNumber,
          floor: Math.max(0, Math.round(input.floor || 0)),
          area: Math.max(1, Number(input.area) || 1),
          maxOccupants: 2,
          roomType: "HOUSE",
          rentalType: "PRIVATE",
        },
      }).unwrap();
      return true;
    } catch (err) {
      toast.error(apiErrorMessage(err, "Không thể lưu phòng. Vui lòng thử lại!", DUPLICATE_ROOM_MESSAGE));
      return false;
    }
  };

  const updateRoomRemote = async (roomId: string, input: Partial<RoomInput>): Promise<boolean> => {
    const body: Record<string, unknown> = {};
    if (input.roomNumber !== undefined) body.roomNumber = cleanRoomNumber(input.roomNumber);
    if (input.floor !== undefined) body.floor = Math.max(0, Math.round(input.floor));
    if (input.area !== undefined) body.area = Math.max(1, Number(input.area) || 1);
    try {
      await updateRoomMutation({ roomId, body }).unwrap();
      return true;
    } catch (err) {
      toast.error(apiErrorMessage(err, "Không thể cập nhật phòng. Vui lòng thử lại!", DUPLICATE_ROOM_MESSAGE));
      return false;
    }
  };

  const [properties, setProperties] = useState<RentalProperty[]>([]);
  const [selectedProperty, setSelectedProperty] = useState<RentalProperty | null>(null);

  // Sync API properties when fetched
  useEffect(() => {
    localStorage.removeItem("tromate_properties");
    if (apiProperties) {
      setProperties(apiProperties);
      setSelectedProperty((prev) => {
        if (!prev) return apiProperties[0] || null;
        const match = apiProperties.find((p) => p.id === prev.id);
        return match || apiProperties[0] || null;
      });
    }
  }, [apiProperties]);

  const saveProperties = (data: RentalProperty[]) => {
    setProperties(data);
  };

  const addProperty = (
    propData: Omit<
      RentalProperty,
      "id" | "occupiedRoomsCount" | "vacantRoomsCount" | "rooms" | "createdAt"
    >
  ): RentalProperty => {
    const newId = `prop-${Date.now()}`;
    const newProperty: RentalProperty = {
      ...propData,
      id: newId,
      occupiedRoomsCount: 0,
      vacantRoomsCount: propData.totalRooms || 0,
      rooms: [],
      createdAt: new Date().toISOString(),
    };

    const updated = [...properties, newProperty];
    saveProperties(updated);
    setSelectedProperty(newProperty);
    return newProperty;
  };

  const updateProperty = (id: string, propData: Partial<RentalProperty>) => {
    const updated = properties.map((p) => (p.id === id ? { ...p, ...propData } : p));
    saveProperties(updated);
    if (selectedProperty?.id === id) {
      setSelectedProperty({ ...selectedProperty, ...propData });
    }
  };

  const deleteProperty = (id: string) => {
    const updated = properties.filter((p) => p.id !== id);
    saveProperties(updated);
    if (selectedProperty?.id === id) {
      setSelectedProperty(updated[0] || null);
    }
  };

  const addRoomUnit = (propertyId: string, roomData: Omit<RoomUnit, "id" | "propertyId">) => {
    const newRoomId = `room-${Date.now()}`;
    const updated = properties.map((prop) => {
      if (prop.id === propertyId) {
        const newRooms = [...prop.rooms, { ...roomData, id: newRoomId, propertyId }];
        const occupied = newRooms.filter((r) => r.status === "OCCUPIED").length;
        const vacant = newRooms.filter((r) => r.status === "VACANT").length;
        return {
          ...prop,
          rooms: newRooms,
          totalRooms: newRooms.length,
          occupiedRoomsCount: occupied,
          vacantRoomsCount: vacant,
        };
      }
      return prop;
    });

    saveProperties(updated);
    const updatedSelected = updated.find((p) => p.id === propertyId);
    if (updatedSelected) setSelectedProperty(updatedSelected);
  };

  const updateRoomUnit = (propertyId: string, roomId: string, roomData: Partial<RoomUnit>) => {
    const updated = properties.map((prop) => {
      if (prop.id === propertyId) {
        const newRooms = prop.rooms.map((r) => (r.id === roomId ? { ...r, ...roomData } : r));
        const occupied = newRooms.filter((r) => r.status === "OCCUPIED").length;
        const vacant = newRooms.filter((r) => r.status === "VACANT").length;
        return {
          ...prop,
          rooms: newRooms,
          occupiedRoomsCount: occupied,
          vacantRoomsCount: vacant,
        };
      }
      return prop;
    });

    saveProperties(updated);
    const updatedSelected = updated.find((p) => p.id === propertyId);
    if (updatedSelected) setSelectedProperty(updatedSelected);
  };

  const deleteRoomUnit = (propertyId: string, roomId: string) => {
    const updated = properties.map((prop) => {
      if (prop.id === propertyId) {
        const newRooms = prop.rooms.filter((r) => r.id !== roomId);
        const occupied = newRooms.filter((r) => r.status === "OCCUPIED").length;
        const vacant = newRooms.filter((r) => r.status === "VACANT").length;
        return {
          ...prop,
          rooms: newRooms,
          totalRooms: newRooms.length,
          occupiedRoomsCount: occupied,
          vacantRoomsCount: vacant,
        };
      }
      return prop;
    });

    saveProperties(updated);
    const updatedSelected = updated.find((p) => p.id === propertyId);
    if (updatedSelected) setSelectedProperty(updatedSelected);
  };

  const updateRoomStatus = (propertyId: string, roomId: string, status: RoomUnitStatus) => {
    updateRoomUnit(propertyId, roomId, { status });
  };

  const assignTenant = (propertyId: string, roomId: string, tenant: TenantInfo) => {
    updateRoomUnit(propertyId, roomId, { currentTenant: tenant, status: "OCCUPIED" });
  };

  const removeTenant = (propertyId: string, roomId: string) => {
    updateRoomUnit(propertyId, roomId, { currentTenant: undefined, status: "VACANT" });
  };

  // Thêm thành viên ở cùng vào phòng đang thuê
  const addRoommateToRoom = (
    propertyId: string,
    roomId: string,
    member: Omit<ResidentMember, "id">
  ) => {
    const prop = properties.find((p) => p.id === propertyId);
    const room = prop?.rooms.find((r) => r.id === roomId);
    if (!room || !room.currentTenant) {
      toast.error("Phòng chưa có người đại diện thuê!");
      return;
    }

    const currentRoommates = room.currentTenant.roommates || [];
    const newMember: ResidentMember = {
      ...member,
      id: `mate-${Date.now()}`,
    };

    const updatedRoommates = [...currentRoommates, newMember];
    const updatedTenant: TenantInfo = {
      ...room.currentTenant,
      roommates: updatedRoommates,
      numberOfResidents: 1 + updatedRoommates.length,
    };

    updateRoomUnit(propertyId, roomId, { currentTenant: updatedTenant });
    toast.success(`Đã thêm bạn ${member.fullName} vào phòng ${room.roomNumber}!`);
  };

  // Cập nhật thông tin thành viên ở cùng
  const updateRoommateInRoom = (
    propertyId: string,
    roomId: string,
    roommateId: string,
    memberData: Partial<ResidentMember>
  ) => {
    const prop = properties.find((p) => p.id === propertyId);
    const room = prop?.rooms.find((r) => r.id === roomId);
    if (!room || !room.currentTenant) return;

    const currentRoommates = room.currentTenant.roommates || [];
    const updatedRoommates = currentRoommates.map((m) =>
      m.id === roommateId ? { ...m, ...memberData } : m
    );

    const updatedTenant: TenantInfo = {
      ...room.currentTenant,
      roommates: updatedRoommates,
    };

    updateRoomUnit(propertyId, roomId, { currentTenant: updatedTenant });
    toast.success("Đã cập nhật thông tin thành viên ở cùng!");
  };

  // Cập nhật thông tin Người đại diện phòng
  const updateTenantInfo = (
    propertyId: string,
    roomId: string,
    tenantData: Partial<TenantInfo>
  ) => {
    const prop = properties.find((p) => p.id === propertyId);
    const room = prop?.rooms.find((r) => r.id === roomId);
    if (!room || !room.currentTenant) return;

    const updatedTenant: TenantInfo = {
      ...room.currentTenant,
      ...tenantData,
    };

    updateRoomUnit(propertyId, roomId, { currentTenant: updatedTenant });
    toast.success("Đã cập nhật thông tin người đại diện phòng!");
  };

  // Xóa thành viên ở cùng khi chuyển đi
  const removeRoommateFromRoom = (propertyId: string, roomId: string, roommateId: string) => {
    const prop = properties.find((p) => p.id === propertyId);
    const room = prop?.rooms.find((r) => r.id === roomId);
    if (!room || !room.currentTenant) return;

    const currentRoommates = room.currentTenant.roommates || [];
    const updatedRoommates = currentRoommates.filter((m) => m.id !== roommateId);
    const updatedTenant: TenantInfo = {
      ...room.currentTenant,
      roommates: updatedRoommates,
      numberOfResidents: 1 + updatedRoommates.length,
    };

    updateRoomUnit(propertyId, roomId, { currentTenant: updatedTenant });
    toast.info("Đã cập nhật danh sách thành viên ở cùng");
  };

  const addUtilityRecord = (propertyId: string, roomId: string, utility: UtilityIndex) => {
    const prop = properties.find((p) => p.id === propertyId);
    const room = prop?.rooms.find((r) => r.id === roomId);
    if (!room) return;

    const existingHistory = room.utilityHistory || [];
    const updatedHistory = [utility, ...existingHistory];
    updateRoomUnit(propertyId, roomId, { utilityHistory: updatedHistory });
  };

  return (
    <PropertyContext.Provider
      value={{
        properties,
        selectedProperty,
        setSelectedProperty,
        isLoading,
        loadFailed: isError && !apiProperties,
        reloadProperties: () => void refetch(),
        addProperty,
        updateProperty,
        deleteProperty,
        addRoomUnit,
        updateRoomUnit,
        deleteRoomUnit,
        updateRoomStatus,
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
      }}
    >
      {children}
    </PropertyContext.Provider>
  );
}

export function useProperty() {
  const context = useContext(PropertyContext);
  if (!context) throw new Error("useProperty must be used within a PropertyProvider");
  return context;
}
