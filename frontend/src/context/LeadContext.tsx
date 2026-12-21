"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { CustomerLead, LeadStatus, AppointmentStatus, InteractionLogItem } from "@/types/lead";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import {
  useGetMyLeadsQuery,
  useUpdateAppointmentMutation,
  useCreateAppointmentMutation,
  useUpdateLeadMutation,
} from "@/store/api/leadApi";
import { describeOccupancy, RentalConfirmModal } from "@/components/dashboard/RentalConfirmModal";

interface LeadContextType {
  leads: CustomerLead[];
  isLoading: boolean;
  addLead: (lead: Omit<CustomerLead, "id" | "createdAt" | "updatedAt" | "interactionLogs">) => void;
  updateLeadStatus: (id: string, status: LeadStatus) => Promise<void> | void;
  updateAppointmentStatus: (id: string, appointmentStatus: AppointmentStatus) => Promise<void> | void;
  rescheduleAppointment: (id: string, newTime: string, newIsoDate?: string) => Promise<void> | void;
  addInteractionLog: (leadId: string, log: Omit<InteractionLogItem, "id">) => void;
  updateLeadNotes: (id: string, notes: string) => Promise<void> | void;
  deleteLead: (id: string) => void;
}

const LeadContext = createContext<LeadContextType | undefined>(undefined);

export function LeadProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const { data: apiLeads, isLoading } = useGetMyLeadsQuery(
    { scope: 'landlord' },
    {
      skip: !isAuthenticated,
      refetchOnFocus: true,
      refetchOnReconnect: true,
    }
  );
  const [createAppointmentApi] = useCreateAppointmentMutation();
  const [updateAppointmentApi] = useUpdateAppointmentMutation();
  const [updateLeadApi] = useUpdateLeadMutation();

  const [leads, setLeads] = useState<CustomerLead[]>([]);
  // Chốt thuê có hệ quả trên phòng, tin đăng và lịch của khách khác: luôn hỏi lại trước khi gửi
  const [rentTarget, setRentTarget] = useState<CustomerLead | null>(null);
  const [isRenting, setIsRenting] = useState(false);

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

  const updateLeadStatus = async (id: string, status: LeadStatus) => {
    const target = leads.find((l) => l.id === id);
    if (status === "RENTED" && target && target.status !== "RENTED") {
      setRentTarget(target);
      return;
    }
    await applyLeadStatus(id, status);
  };

  const confirmRent = async () => {
    if (!rentTarget) return;
    setIsRenting(true);
    await applyLeadStatus(rentTarget.id, "RENTED");
    setIsRenting(false);
    setRentTarget(null);
  };

  const applyLeadStatus = async (id: string, status: LeadStatus) => {
    const targetLead = leads.find((l) => l.id === id);
    let nextAppointmentStatus = targetLead?.appointmentStatus;
    if (status === 'APPOINTMENT') {
      nextAppointmentStatus = 'CONFIRMED';
    } else if (status === 'NEW' || status === 'CONTACTED') {
      if (targetLead?.appointmentTime) {
        nextAppointmentStatus = 'PENDING_CONFIRM';
      }
    } else if (status === 'RENTED') {
      nextAppointmentStatus = 'COMPLETED';
    } else if (status === 'REJECTED') {
      nextAppointmentStatus = 'CANCELLED';
    }

    const updated = leads.map((l) =>
      l.id === id
        ? {
            ...l,
            status,
            appointmentStatus: nextAppointmentStatus,
            updatedAt: new Date().toISOString(),
          }
        : l
    );
    saveLeads(updated);

    try {
      const res = await updateLeadApi({ id, status }).unwrap();
      if (status === "RENTED") {
        toast.success("Đã chốt thuê.", { description: describeOccupancy(res?.data?.occupancy ?? res?.occupancy) });
      } else {
        toast.success("Đã cập nhật trạng thái khách hàng!");
      }
    } catch (err: any) {
      console.error("Failed to update lead status on backend:", err);
      saveLeads(leads); // hoàn tác thay đổi tạm trên giao diện vì máy chủ chưa lưu
      toast.error((typeof err?.data?.message === "string" && err.data.message) || "Không thể cập nhật trạng thái khách hàng. Vui lòng thử lại sau!");
    }
  };

  const updateAppointmentStatus = async (id: string, appointmentStatus: AppointmentStatus) => {
    const targetLead = leads.find((l) => l.id === id);
    if (targetLead?.appointmentId) {
      let backendStatus: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' = 'PENDING';
      if (appointmentStatus === 'CONFIRMED') backendStatus = 'CONFIRMED';
      else if (appointmentStatus === 'COMPLETED') backendStatus = 'COMPLETED';
      else if (appointmentStatus === 'CANCELLED') backendStatus = 'CANCELLED';

      try {
        await updateAppointmentApi({
          id: targetLead.appointmentId,
          status: backendStatus,
        }).unwrap();
      } catch (err: any) {
        console.error("Failed to update appointment on backend:", err);
        toast.error((typeof err?.data?.message === "string" && err.data.message) || "Không thể cập nhật lịch hẹn. Vui lòng thử lại sau!");
        return;
      }
    }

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

        // Xem phòng xong chưa phải là chốt thuê: trạng thái khách giữ nguyên (khớp với máy chủ)
        let nextStatus = l.status;
        if (appointmentStatus === 'CONFIRMED') {
          nextStatus = 'APPOINTMENT';
        } else if (appointmentStatus === 'CANCELLED') {
          nextStatus = 'REJECTED';
        }

        return {
          ...l,
          status: nextStatus,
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

  const rescheduleAppointment = async (id: string, newTime: string, newIsoDate?: string) => {
    const targetLead = leads.find((l) => l.id === id);
    let createdApptId: string | undefined = targetLead?.appointmentId;

    if (newIsoDate) {
      try {
        if (targetLead?.appointmentId) {
          await updateAppointmentApi({
            id: targetLead.appointmentId,
            scheduledAt: newIsoDate,
            status: 'CONFIRMED',
          }).unwrap();
        } else {
          const res = await createAppointmentApi({
            leadId: id,
            scheduledAt: newIsoDate,
          }).unwrap();
          createdApptId = res?.data?.id || res?.id;
        }
      } catch (err: any) {
        console.error("Failed to schedule appointment on backend:", err);
        toast.error((typeof err?.data?.message === "string" && err.data.message) || "Không thể cập nhật lịch hẹn trên hệ thống. Vui lòng thử lại sau!");
        return;
      }
    }

    const isNewSchedule = !targetLead?.appointmentTime;
    const updated = leads.map((l) => {
      if (l.id === id) {
        const newLogs = [
          {
            id: `log-${Date.now()}`,
            action: "BOOKED_TOUR" as const,
            actionLabel: isNewSchedule ? `Hẹn xem phòng vào: ${newTime}` : `Đổi lịch hẹn sang: ${newTime}`,
            timestamp: "Vừa xong",
            targetListingId: l.listingId,
            targetListingTitle: l.listingTitle,
            detail: `Hẹn: ${newTime}`,
          },
          ...l.interactionLogs,
        ];
        return {
          ...l,
          status: 'APPOINTMENT' as LeadStatus,
          appointmentId: createdApptId || l.appointmentId,
          appointmentTime: newTime,
          appointmentScheduledAt: newIsoDate || l.appointmentScheduledAt,
          appointmentStatus: "CONFIRMED" as AppointmentStatus,
          interactionLogs: newLogs,
          updatedAt: new Date().toISOString(),
        };
      }
      return l;
    });
    saveLeads(updated);
    toast.success(isNewSchedule ? `Đã đặt lịch hẹn xem phòng: ${newTime}` : `Đã cập nhật lịch hẹn mới: ${newTime}`);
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

  const updateLeadNotes = async (id: string, notes: string) => {
    try {
      await updateLeadApi({ id, note: notes }).unwrap();
    } catch (err: any) {
      console.error("Failed to update lead note on backend:", err);
      toast.error((typeof err?.data?.message === "string" && err.data.message) || "Không thể lưu ghi chú. Vui lòng thử lại sau!");
      return;
    }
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
      <RentalConfirmModal
        isOpen={!!rentTarget}
        action="OCCUPY"
        renterName={rentTarget?.customerName}
        subject={rentTarget?.listingTitle}
        isLoading={isRenting}
        onConfirm={confirmRent}
        onClose={() => setRentTarget(null)}
      />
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
