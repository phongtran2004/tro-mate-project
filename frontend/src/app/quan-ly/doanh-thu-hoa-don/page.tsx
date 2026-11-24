"use client";

import React from "react";
import { FutureFeatureNotice } from "@/components/common/FutureFeatureNotice";
import { InvoiceManager } from "@/components/dashboard/InvoiceManager";
import { FEATURES } from "@/lib/featureFlags";

export default function InvoicePage() {
  if (!FEATURES.landlordInvoices) {
    return (
      <FutureFeatureNotice
        title="Doanh thu & hóa đơn"
        description="Quản lý hóa đơn điện nước và doanh thu cho thuê chưa được mở trong phiên bản này. Trọ Mate hiện tập trung vào đăng tin, tìm phòng và kết nối người thuê."
        backHref="/quan-ly/tin-dang"
        backLabel="Về quản lý tin đăng"
      />
    );
  }
  return <InvoiceManager />;
}
