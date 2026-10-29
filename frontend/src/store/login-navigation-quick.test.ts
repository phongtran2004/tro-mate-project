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
  // Quản trị viên (Admin) luôn được tách biệt và chuyển hướng thẳng sang Cổng Quản trị (/admin)
  if (user.role === "ADMIN") {
    return {
      redirectTo: "/admin",
      actionMessage: "Xác thực Quản trị viên thành công! Đang chuyển đến Cổng Quản trị...",
      menuCardType: "NONE",
    };
  }

  // Tất cả người dùng thông thường (Chủ trọ, Khách thuê) -> Ở lại trang hiện tại (Trang chủ)
  const redirectTo = currentPath.startsWith("/admin") ? "/" : null;
  const actionMessage = "Chào mừng bạn quay trở lại Trọ Mate!";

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
  it("Case 1: Admin đăng nhập -> Tự động chuyển hướng sang /admin (Cổng Quản trị riêng biệt)", () => {
    const adminUser = {
      role: "ADMIN",
      isLandlord: false,
      hasActiveListing: false,
      listingCount: 0,
    };

    const result = computeLoginRedirect("/", adminUser);
    expect(result.redirectTo).toBe("/admin");
    expect(result.actionMessage).toContain("Cổng Quản trị");
  });

  it("Case 1b: Admin dù có thuộc tính landlord cũng được ưu tiên điều hướng về /admin", () => {
    const adminUser = {
      role: "ADMIN",
      isLandlord: true,
      hasActiveListing: true,
      listingCount: 5,
    };

    const result = computeLoginRedirect("/", adminUser);
    expect(result.redirectTo).toBe("/admin");
  });

  // Case 2: Chủ trọ lớn (Sở hữu dãy trọ / nhiều tin đăng)
  it("Case 2: Chủ trọ đăng nhập từ trang chủ -> Ở LẠI Trang chủ '/', menu có thẻ Chủ trọ", () => {
    const landlordUser = {
      role: "USER",
      isLandlord: true,
      hasActiveListing: true,
      listingCount: 5,
    };

    const result = computeLoginRedirect("/", landlordUser);
    expect(result.redirectTo).toBeNull(); // Ở lại trang chủ
    expect(result.menuCardType).toBe("RED_LANDLORD");
  });

  it("Case 2b: Chủ trọ nếu đang ở link /admin -> Bị đá về Trang chủ '/'", () => {
    const landlordUser = {
      role: "USER",
      isLandlord: true,
      hasActiveListing: true,
      listingCount: 5,
    };

    const result = computeLoginRedirect("/admin", landlordUser);
    expect(result.redirectTo).toBe("/");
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
