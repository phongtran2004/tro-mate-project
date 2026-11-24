"use client";

import React, { createContext, useContext, useEffect, useState, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { baseApi } from "@/store/api/baseApi";
import { toast } from "sonner";
import { createThrottledInvoker } from "@/lib/listingPreload";

/** Một loạt sự kiện realtime về tin đăng chỉ làm tải lại dữ liệu tối đa một lần mỗi khoảng này. */
const LISTING_REFRESH_INTERVAL_MS = 5000;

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
      if (
        user?.role === "ADMIN" ||
        (typeof window !== "undefined" && window.location.pathname.startsWith("/admin"))
      ) {
        newSocket.emit("join_admin");
      }
    });

    newSocket.on("disconnect", () => {
      setIsConnected(false);
    });

    // Realtime events from Backend Gateway
    // Mỗi lượt xem tin phát một sự kiện; gộp lại để không tải lại danh sách tin cho từng lượt xem
    const refreshListingsAfterView = createThrottledInvoker(() => {
      dispatch(baseApi.util.invalidateTags([{ type: "Listing" }]));
    }, LISTING_REFRESH_INTERVAL_MS);
    newSocket.on("listing:viewed", () => {
      refreshListingsAfterView();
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

    // Helper invalidate toàn diện cache listing (cả admin portal, landlord dashboard, search và stats)
    const invalidateAllListingTags = createThrottledInvoker(() => {
      dispatch(
        baseApi.util.invalidateTags([
          "Listing",
          { type: "Listing", id: "ADMIN_LIST" },
          { type: "Listing", id: "LIST" },
          { type: "Listing", id: "SEARCH" },
          { type: "Listing", id: "STATS" },
        ])
      );
    }, LISTING_REFRESH_INTERVAL_MS);

    // Lắng nghe cập nhật tin đăng hoặc tích xanh realtime dành riêng cho chủ trọ
    const handleListingUpdated = (data: any) => {
      // Tự động làm mới cache Listing trên toàn hệ thống (không cần F5)
      invalidateAllListingTags();

      // Nếu đang thao tác ở trang Quản trị Admin, không phát toast chủ trọ để tránh bị trùng lặp toast thao tác
      const isAdminPath =
        typeof window !== "undefined" && window.location.pathname.startsWith("/admin");
      if (isAdminPath) return;

      // Nếu có thông tin posterId thì chỉ hiển thị toast nếu là chính chủ tin đăng
      if (data?.posterId && user?.id && String(data.posterId) !== String(user.id)) {
        return;
      }

      const listingId = data?.id || data?.listingId || "item";

      if (data?.verificationStatus === "VERIFIED") {
        toast.success(`Tin đăng "${data?.title || ""}" đã được cấp Tích xanh chính chủ!`, {
          id: `verify-success-${listingId}`,
          duration: 7000,
        });
      } else if (data?.verificationStatus === "REJECTED") {
        toast.error(
          `Hồ sơ xác minh tin "${data?.title || ""}" bị từ chối: ${
            data?.verificationRejectionReason || "Vui lòng kiểm tra lại giấy tờ."
          }`,
          {
            id: `verify-reject-${listingId}`,
            duration: 8000,
          }
        );
      } else if (data?.status === "REJECTED") {
        toast.error(
          `Tin đăng "${data?.title || ""}" đã bị từ chối: ${
            data?.rejectionReason || "Không đạt tiêu chuẩn kiểm duyệt."
          }`,
          {
            id: `reject-${listingId}`,
            duration: 8000,
          }
        );
      } else if (data?.status === "PUBLISHED" && data?.previousStatus === "PENDING") {
        toast.success(`Tin đăng "${data?.title || ""}" đã được phê duyệt và hiển thị trên sàn!`, {
          id: `approve-${listingId}`,
          duration: 6000,
        });
      }
    };

    // Sự kiện toàn sàn thay đổi trạng thái: Chỉ làm mới ngầm cache dữ liệu (không phát toast cá nhân)
    const handleListingStatusChanged = (_data: any) => {
      invalidateAllListingTags();
    };

    // Lắng nghe có hồ sơ xác minh mới từ chủ trọ gửi lên (dành cho Admin)
    const handleVerificationRequested = (data: any) => {
      // Invalidate cache Listing để tự động nhảy số hồ sơ chờ duyệt và cập nhật bảng
      invalidateAllListingTags();

      const isAdmin =
        user?.role === "ADMIN" ||
        (typeof window !== "undefined" && window.location.pathname.startsWith("/admin"));

      if (!isAdmin) return;

      toast.info(
        `📋 Hồ sơ xác minh mới: Chủ trọ ${data?.posterName || ""} vừa gửi hồ sơ cho tin "${data?.listingTitle || ""}"`,
        {
          duration: 8000,
          action: {
            label: "Xem ngay",
            onClick: () => {
              window.location.href = "/admin/tin-dang";
            },
          },
        }
      );
    };

    const handleAdminListingUpdated = (_data: any) => {
      invalidateAllListingTags();
    };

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

    newSocket.on("listing:updated", handleListingUpdated);
    newSocket.on("listing:status_changed", handleListingStatusChanged);
    newSocket.on("admin:verification_requested", handleVerificationRequested);
    newSocket.on("admin:listing_updated", handleAdminListingUpdated);
    newSocket.on("admin:report_created", handleNewReport);
    newSocket.on("catalog:listing_packages_updated", handlePackagesUpdated);

    if (
      user?.role === "ADMIN" ||
      (typeof window !== "undefined" && window.location.pathname.startsWith("/admin"))
    ) {
      newSocket.emit("join_admin");
    }

    return () => {
      newSocket.off("listing:updated", handleListingUpdated);
      newSocket.off("listing:status_changed", handleListingStatusChanged);
      newSocket.off("admin:verification_requested", handleVerificationRequested);
      newSocket.off("admin:listing_updated", handleAdminListingUpdated);
      newSocket.off("admin:report_created", handleNewReport);
      newSocket.off("catalog:listing_packages_updated", handlePackagesUpdated);
      refreshListingsAfterView.cancel();
      invalidateAllListingTags.cancel();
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
