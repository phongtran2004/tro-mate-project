"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { CustomerLead, LeadStatus, AppointmentStatus, InteractionLogItem } from "@/types/lead";
import { MOCK_LEADS } from "@/data/mockLeads";
import { toast } from "sonner";

interface LeadContextType {
  leads: CustomerLead[];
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
  // Khởi tạo bằng MOCK_LEADS đồng bộ giữa SSR và Client (chống hydration error)
  const [leads, setLeads] = useState<CustomerLead[]>(MOCK_LEADS);

  useEffect(() => {
    const saved = localStorage.getItem("tromate_leads");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Tự động migrate data để đảm bảo mọi lead đều có listingImage, listingPrice và interactionLogs đầy đủ
          const migrated = parsed.map((item: any, idx: number) => {
            const mockRef = MOCK_LEADS.find((m) => m.id === item.id) || MOCK_LEADS[idx] || MOCK_LEADS[0];
            return {
              ...item,
              listingImage: item.listingImage || mockRef.listingImage || "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80",
              listingPrice: item.listingPrice || mockRef.listingPrice || 3500000,
              interactionLogs:
                Array.isArray(item.interactionLogs) && item.interactionLogs.length > 0
                  ? item.interactionLogs
                  : (mockRef.interactionLogs || [
                      {
                        id: `log-fallback-${idx}-1`,
                        action: "VIEWED_PHONE",
                        actionLabel: "Bấm Hiện & Xem số điện thoại chủ nhà",
                        timestamp: "24/08/2026 09:15",
                        targetListingId: item.listingId || "tro-103",
                        targetListingTitle: item.listingTitle || "Phòng trọ cho thuê",
                      },
                      {
                        id: `log-fallback-${idx}-2`,
                        action: "SAVED_LISTING",
                        actionLabel: "Đã lưu tin vào danh sách yêu thích",
                        timestamp: "24/08/2026 09:10",
                        targetListingId: item.listingId || "tro-103",
                        targetListingTitle: item.listingTitle || "Phòng trọ cho thuê",
                      },
                    ]),
            };
          });

          // Nếu số lượng parsed ít hơn MOCK_LEADS (phiên bản mock mới thêm lead), bổ sung các lead mới
          if (migrated.length < MOCK_LEADS.length) {
            const existingIds = new Set(migrated.map((m: any) => m.id));
            const missingLeads = MOCK_LEADS.filter((m) => !existingIds.has(m.id));
            const merged = [...migrated, ...missingLeads];
            setLeads(merged);
            localStorage.setItem("tromate_leads", JSON.stringify(merged));
            return;
          }

          setLeads(migrated);
        }
      } catch {
        setLeads(MOCK_LEADS);
      }
    }
  }, []);

  const saveLeads = (data: CustomerLead[]) => {
    setLeads(data);
    localStorage.setItem("tromate_leads", JSON.stringify(data));
  };

  const addLead = (leadData: Omit<CustomerLead, "id" | "createdAt" | "updatedAt" | "interactionLogs">) => {
    const newLead: CustomerLead = {
      ...leadData,
      id: `lead-${Date.now()}`,
      listingImage: leadData.listingImage || "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80",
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
