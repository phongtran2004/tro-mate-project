"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { CustomerLead, LeadStatus, AppointmentStatus, InteractionLogItem } from "@/types/lead";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useGetMyLeadsQuery } from "@/store/api/leadApi";

interface LeadContextType {
  leads: CustomerLead[];
  isLoading: boolean;
  addLead: (lead: Omit<CustomerLead, "id" | "createdAt" | "updatedAt" | "interactionLogs">) => void;
  updateLeadStatus: (id: string, status: LeadStatus) => void;
  updateAppointmentStatus: (id: string, appointmentStatus: AppointmentStatus) => void;
  rescheduleAppointment: (id: string, newTime: string) => void;
  addInteractionLog: (leadId: string, log: Omit<InteractionLogItem, "id">) => void;
  updateLeadNotes: (id: string, notes: string) => void;
  deleteLead: (id: string) => void;
}

const LeadContext = createContext<LeadContextType | undefined>(undefined);

export function LeadProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const { data: apiLeads, isLoading } = useGetMyLeadsQuery(undefined, {
    skip: !isAuthenticated,
  });

  const [leads, setLeads] = useState<CustomerLead[]>([]);

  useEffect(() => {
    // Clear stale mock leads from localStorage
    localStorage.removeItem("tromate_leads");
    if (apiLeads) {
      setLeads(apiLeads);
    }
  }, [apiLeads]);

  const saveLeads = (data: CustomerLead[]) => {
    setLeads(data);
  };

  const addLead = (leadData: Omit<CustomerLead, "id" | "createdAt" | "updatedAt" | "interactionLogs">) => {
    const newLead: CustomerLead = {
      ...leadData,
      id: `lead-${Date.now()}`,
      listingImage: leadData.listingImage || "/images/room-fallback.svg",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      interactionLogs: [
        {
          id: `log-${Date.now()}-1`,
          action: "SUBMITTED_FORM",
          actionLabel: "Gửi thông tin liên hệ thuê phòng từ trang chi tiết",
          timestamp: "Vừa xong",
          targetListingId: leadData.listingId,
          targetListingTitle: leadData.listingTitle,
        },
      ],
    };
    const updated = [newLead, ...leads];
    saveLeads(updated);
    toast.success(`Đã thêm khách hàng tiềm năng: ${leadData.customerName}`);
  };

  const updateLeadStatus = (id: string, status: LeadStatus) => {
    const updated = leads.map((l) =>
      l.id === id ? { ...l, status, updatedAt: new Date().toISOString() } : l
    );
    saveLeads(updated);
    toast.success("Đã cập nhật trạng thái khách hàng!");
  };

  const updateAppointmentStatus = (id: string, appointmentStatus: AppointmentStatus) => {
    const updated = leads.map((l) => {
      if (l.id === id) {
        const newLogs = [
          {
            id: `log-${Date.now()}`,
            action: "NOTE_ADDED" as const,
            actionLabel: `Cập nhật lịch hẹn: ${
              appointmentStatus === "COMPLETED"
                ? "Đã hoàn thành xem phòng"
                : appointmentStatus === "CONFIRMED"
                ? "Đã xác nhận lịch hẹn"
                : "Đã hủy lịch hẹn"
            }`,
            timestamp: "Vừa xong",
            targetListingId: l.listingId,
            targetListingTitle: l.listingTitle,
          },
          ...l.interactionLogs,
        ];
        return {
          ...l,
          appointmentStatus,
          interactionLogs: newLogs,
          updatedAt: new Date().toISOString(),
        };
      }
      return l;
    });
    saveLeads(updated);
    toast.success("Đã cập nhật trạng thái lịch hẹn!");
  };

  const rescheduleAppointment = (id: string, newTime: string) => {
    const updated = leads.map((l) => {
      if (l.id === id) {
        const newLogs = [
          {
            id: `log-${Date.now()}`,
            action: "BOOKED_TOUR" as const,
            actionLabel: `Đổi lịch hẹn sang: ${newTime}`,
            timestamp: "Vừa xong",
            targetListingId: l.listingId,
            targetListingTitle: l.listingTitle,
            detail: `Hẹn mới: ${newTime}`,
          },
          ...l.interactionLogs,
        ];
        return {
          ...l,
          appointmentTime: newTime,
          appointmentStatus: "CONFIRMED" as AppointmentStatus,
          interactionLogs: newLogs,
          updatedAt: new Date().toISOString(),
        };
      }
      return l;
    });
    saveLeads(updated);
    toast.success(`Đã cập nhật lịch hẹn mới: ${newTime}`);
  };

  const addInteractionLog = (leadId: string, log: Omit<InteractionLogItem, "id">) => {
    const updated = leads.map((l) => {
      if (l.id === leadId) {
        const newLogItem: InteractionLogItem = {
          ...log,
          id: `log-${Date.now()}`,
        };
        return {
          ...l,
          interactionLogs: [newLogItem, ...l.interactionLogs],
          updatedAt: new Date().toISOString(),
        };
      }
      return l;
    });
    saveLeads(updated);
  };

  const updateLeadNotes = (id: string, notes: string) => {
    const updated = leads.map((l) =>
      l.id === id ? { ...l, notes, updatedAt: new Date().toISOString() } : l
    );
    saveLeads(updated);
    toast.success("Đã lưu ghi chú!");
  };

  const deleteLead = (id: string) => {
    const updated = leads.filter((l) => l.id !== id);
    saveLeads(updated);
    toast.success("Đã xóa khách hàng!");
  };

  return (
    <LeadContext.Provider
      value={{
        leads,
        isLoading,
        addLead,
        updateLeadStatus,
        updateAppointmentStatus,
        rescheduleAppointment,
        addInteractionLog,
        updateLeadNotes,
        deleteLead,
      }}
    >
      {children}
    </LeadContext.Provider>
  );
}

export function useLeads() {
  const context = useContext(LeadContext);
  if (!context) {
    throw new Error("useLeads must be used within a LeadProvider");
  }
  return context;
}
