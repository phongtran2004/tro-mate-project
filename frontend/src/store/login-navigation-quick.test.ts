import { describe, it, expect } from "vitest";

// Mô phỏng logic điều hướng đăng nhập đã triển khai trong AuthModal.tsx
function computeLoginRedirect(
  currentPath: string,
  user: {
    role: string;
    isLandlord: boolean;
    hasActiveListing: boolean;
    listingCount: number;
  }
): { redirectTo: string | null; actionMessage: string; menuCardType: "RED_LANDLORD" | "YELLOW_SUBLEASE" | "NONE" } {
  const isFromHomepage = currentPath === "/";

  // Context Preservation Guard: Chỉ xét auto-redirect khi xuất phát từ Trang chủ '/'
  let redirectTo: string | null = null;
  let actionMessage = "";

  if (isFromHomepage && user.isLandlord) {
    redirectTo = "/quan-ly";
    actionMessage = "Chào mừng bạn quay lại! Đang chuyển đến trang Quản lý cho chủ trọ...";
  } else {
    redirectTo = null; // Ở lại trang hiện tại (Context Preserved)
    actionMessage = "Chào mừng bạn quay trở lại Trọ Mate!";
  }

  // Header Avatar Card Type
  let menuCardType: "RED_LANDLORD" | "YELLOW_SUBLEASE" | "NONE" = "NONE";
  if (user.isLandlord) {
    menuCardType = "RED_LANDLORD";
  } else if ((user.listingCount ?? 0) > 0) {
    menuCardType = "YELLOW_SUBLEASE";
  } else {
    menuCardType = "NONE";
  }

  return { redirectTo, actionMessage, menuCardType };
}

describe("⚡ Quick Test: Cơ Chế Đăng Nhập & Điều Hướng Thông Minh", () => {
  // Case 1: Quản trị viên (Admin)
  it("Case 1: Admin đăng nhập từ trang chủ -> Chuyển đến /quan-ly", () => {
    const adminUser = {
      role: "ADMIN",
      isLandlord: true,
      hasActiveListing: false,
      listingCount: 0,
    };

    const result = computeLoginRedirect("/", adminUser);
    expect(result.redirectTo).toBe("/quan-ly");
    expect(result.menuCardType).toBe("RED_LANDLORD");
  });

  it("Case 1b: Admin đăng nhập khi đang xem phòng chi tiết -> Ở lại trang xem phòng (Context Preserved)", () => {
    const adminUser = {
      role: "ADMIN",
      isLandlord: true,
      hasActiveListing: false,
      listingCount: 0,
    };

    const result = computeLoginRedirect("/phong-tro/can-ho-studio-q1", adminUser);
    expect(result.redirectTo).toBeNull(); // Không bị cướp màn hình
  });

  // Case 2: Chủ trọ lớn (Sở hữu dãy trọ / nhiều tin đăng)
  it("Case 2: Chủ trọ đăng nhập từ trang chủ -> Tự động chuyển vào /quan-ly", () => {
    const landlordUser = {
      role: "USER",
      isLandlord: true,
      hasActiveListing: true,
      listingCount: 5,
    };

    const result = computeLoginRedirect("/", landlordUser);
    expect(result.redirectTo).toBe("/quan-ly");
    expect(result.menuCardType).toBe("RED_LANDLORD");
  });

  it("Case 2b: Chủ trọ đăng nhập khi đang xem bản đồ /ban-do -> Ở lại /ban-do", () => {
    const landlordUser = {
      role: "USER",
      isLandlord: true,
      hasActiveListing: true,
      listingCount: 5,
    };

    const result = computeLoginRedirect("/ban-do", landlordUser);
    expect(result.redirectTo).toBeNull();
  });

  // Case 3: Người thuê thuần túy (0 bài đăng)
  it("Case 3: Người thuê đăng nhập từ trang chủ -> Ở LẠI trang chủ '/'", () => {
    const renterUser = {
      role: "USER",
      isLandlord: false,
      hasActiveListing: false,
      listingCount: 0,
    };

    const result = computeLoginRedirect("/", renterUser);
    expect(result.redirectTo).toBeNull(); // Ở lại trang chủ
    expect(result.menuCardType).toBe("NONE"); // Không hiện card rườm rà
  });

  // Case 4: Người nhượng phòng / tìm ở ghép (Đúng 1 bài đăng)
  it("Case 4: Sinh viên pass phòng (1 tin) đăng nhập từ trang chủ -> Ở LẠI trang chủ '/', hiện Card vàng riêng", () => {
    const subleaseUser = {
      role: "USER",
      isLandlord: false, // Không bị coi là chủ trọ!
      hasActiveListing: true,
      listingCount: 1,
    };

    const result = computeLoginRedirect("/", subleaseUser);
    expect(result.redirectTo).toBeNull(); // Tuyệt đối không cướp ngữ cảnh
    expect(result.menuCardType).toBe("YELLOW_SUBLEASE"); // Card vàng dẫn tới /quan-ly/tin-dang
  });

  // Case 5: Người dùng có tin hết hạn / đã nhượng xong (0 tin active)
  it("Case 5: Người có tin đã hết hạn -> Ở LẠI trang chủ, menu người thuê", () => {
    const expiredUser = {
      role: "USER",
      isLandlord: false,
      hasActiveListing: false,
      listingCount: 0,
    };

    const result = computeLoginRedirect("/", expiredUser);
    expect(result.redirectTo).toBeNull();
    expect(result.menuCardType).toBe("NONE");
  });
});
