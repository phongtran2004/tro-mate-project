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

    // Thông báo khiếu nại mới realtime tới Admin
    const handleNewReport = (report: any) => {
      // Invalidate tags để tự động nhảy số khiếu nại chờ xử lý và cập nhật bảng
      dispatch(baseApi.util.invalidateTags([{ type: "Report" }, { type: "Listing" }]));

      // Chỉ hiển thị toast nếu là Admin hoặc đang ở trong trang Admin
      const isAdmin =
        user?.role === "ADMIN" ||
        (typeof window !== "undefined" && window.location.pathname.startsWith("/admin"));

      if (!isAdmin) return;

      const reasonLabels: Record<string, string> = {
        WRONG_ADDRESS: "Sai địa chỉ / Bản đồ",
        WRONG_INFO: "Sai thông tin phòng",
        FAKE_PHOTOS: "Hình ảnh giả mạo",
        DUPLICATED: "Tin đăng trùng lặp",
        UNREACHABLE: "Không liên lạc được",
        FAKE_LISTING: "Lừa đảo / Phòng ảo",
        ALREADY_RENTED: "Phòng đã cho thuê",
        MAP_ERROR: "Lỗi định vị bản đồ",
        OTHER: "Vi phạm bài đăng",
      };

      const reasonName = reasonLabels[report?.reason] || report?.reason || "Khiếu nại bài đăng mới";
      const reporter = report?.reporterName || "Khách thuê";
      const listing = report?.listingTitle ? `tin "${report.listingTitle}"` : "bài đăng";

      toast.error(`⚠️ Khiếu nại mới: ${reasonName}`, {
        id: `report-${report?.id || Date.now()}`,
        description: `${reporter} vừa gửi phản ánh vi phạm ${listing}. Nhấn để xử lý ngay.`,
        duration: 9000,
        dismissible: true,
        action: {
          label: "Xử lý",
          onClick: () => {
            window.location.href = `/admin/khieu-nai?reportId=${report?.id || ""}`;
          },
        },
      });
    };

    const handlePackagesUpdated = (_packages: any) => {
      dispatch(baseApi.util.invalidateTags(["Package"]));
    };

    const handleLeaderboardUpdated = () => {
      dispatch(baseApi.util.invalidateTags([{ type: "Listing" }]));
    };

    newSocket.on("admin:report_created", handleNewReport);
    newSocket.on("catalog:listing_packages_updated", handlePackagesUpdated);
    newSocket.on("listings:boost_leaderboard_updated", handleLeaderboardUpdated);

    if (
      user?.role === "ADMIN" ||
      (typeof window !== "undefined" && window.location.pathname.startsWith("/admin"))
    ) {
      newSocket.emit("join_admin");
    }

    return () => {
      newSocket.off("admin:report_created", handleNewReport);
      newSocket.off("catalog:listing_packages_updated", handlePackagesUpdated);
      newSocket.off("listings:boost_leaderboard_updated", handleLeaderboardUpdated);
      newSocket.disconnect();
      socketRef.current = null;
    };
  }, [dispatch, user?.id, user?.role, accessToken]);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
}
