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
import { MOCK_PROPERTIES } from "@/data/mockProperties";
import { toast } from "sonner";

interface PropertyContextType {
  properties: RentalProperty[];
  selectedProperty: RentalProperty | null;
  setSelectedProperty: (prop: RentalProperty | null) => void;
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
}

const PropertyContext = createContext<PropertyContextType | undefined>(undefined);

export function PropertyProvider({ children }: { children: React.ReactNode }) {
  const [properties, setProperties] = useState<RentalProperty[]>(MOCK_PROPERTIES);
  const [selectedProperty, setSelectedProperty] = useState<RentalProperty | null>(
    MOCK_PROPERTIES[0] || null
  );

  useEffect(() => {
    const saved = localStorage.getItem("tromate_properties");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Bổ sung các property mới nếu mock có thêm
          const existingIds = new Set(parsed.map((p: any) => p.id));
          const missingProps = MOCK_PROPERTIES.filter((p) => !existingIds.has(p.id));
          const merged = [...parsed, ...missingProps];

          setProperties(merged);
          if (merged.length > 0) setSelectedProperty(merged[0]);
          return;
        }
      } catch {
        // ignore
      }
    }
  }, []);

  const saveProperties = (data: RentalProperty[]) => {
    setProperties(data);
    localStorage.setItem("tromate_properties", JSON.stringify(data));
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

  // Cập nhật thông tin Người đại diện hợp đồng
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
    toast.success("Đã cập nhật thông tin người đại diện hợp đồng!");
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
