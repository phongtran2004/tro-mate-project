"use client";

import React, { createContext, useContext, useEffect, useState, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { baseApi } from "@/store/api/baseApi";
import { toast } from "sonner";

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
}

const SocketContext = createContext<SocketContextType>({
  socket: null,
  isConnected: false,
});

export const useSocket = () => useContext(SocketContext);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const dispatch = useAppDispatch();
  const auth = useAppSelector((state) => state.auth);
  const user = auth.user;
  const accessToken = auth.accessToken;

  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";
    const socketHost = apiUrl.replace(/\/api\/v1\/?$/, "");

    const token = accessToken || localStorage.getItem("tromate_access_token") || "";

    const newSocket = io(`${socketHost}/realtime`, {
      transports: ["polling", "websocket"],
      auth: { token },
      query: { token },
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
    });

    socketRef.current = newSocket;
    setSocket(newSocket);

    newSocket.on("connect", () => {
      setIsConnected(true);
      if (user?.id) {
        newSocket.emit("join_user", user.id);
      }
    });

    newSocket.on("disconnect", () => {
      setIsConnected(false);
    });

    // Realtime events from Backend Gateway
    newSocket.on("listing:viewed", (data: { listingId: string; viewCount: number }) => {
      // Refresh listing cache smoothly without page reload
      dispatch(baseApi.util.invalidateTags([{ type: "Listing" }]));
    });

    // Khi khách bấm Zalo / SĐT: cập nhật ngầm danh sách & số liệu, không hiển thị toast làm phiền
    newSocket.on("lead:created", () => {
      dispatch(baseApi.util.invalidateTags([{ type: "Lead" }]));
    });

    // Toast khi khách ĐẶT LỊCH HẸN MỚI
    newSocket.on("appointment:created", (data: any) => {
      dispatch(baseApi.util.invalidateTags([{ type: "Lead" }, { type: "Appointment" }]));
      const customerName = data?.lead?.user?.fullName || data?.customerName || "Khách thuê";
      const listingTitle = data?.lead?.listing?.title || "phòng trọ";
      if (data?.isUpdate) {
        toast.success(`Khách hàng ${customerName} vừa thay đổi lịch hẹn xem ${listingTitle}`, {
          duration: 5000,
        });
      } else {
        toast.success(`Khách hàng ${customerName} vừa đặt lịch hẹn xem ${listingTitle}`, {
          duration: 5000,
        });
      }
    });

    // Toast khi khách THAY ĐỔI THÔNG TIN LỊCH HẸN
    newSocket.on("appointment:updated", (data: any) => {
      dispatch(baseApi.util.invalidateTags([{ type: "Lead" }, { type: "Appointment" }]));
      const customerName = data?.lead?.user?.fullName || data?.customerName || "Khách thuê";
      const listingTitle = data?.lead?.listing?.title || "phòng trọ";
      toast.success(`Khách hàng ${customerName} vừa thay đổi lịch hẹn xem ${listingTitle}`, {
        duration: 5000,
      });
    });

    newSocket.on("lead:updated", () => {
      dispatch(baseApi.util.invalidateTags([{ type: "Lead" }]));
    });

    newSocket.on("wallet:updated", () => {
      dispatch(baseApi.util.invalidateTags([{ type: "Wallet" }]));
    });

    return () => {
      newSocket.disconnect();
      socketRef.current = null;
    };
  }, [dispatch, user?.id, accessToken]);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
}
