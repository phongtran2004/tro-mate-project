import type { Metadata } from "next";
import Script from "next/script";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/common/Header";
import { Footer } from "@/components/common/Footer";
import { AIChatPopup } from "@/components/ai/AIChatPopup";
import { AuthProvider } from "@/context/AuthContext";
import { SocketProvider } from "@/context/SocketContext";
import { SavedProvider } from "@/context/SavedContext";
import { ListingProvider } from "@/context/ListingContext";
import { PropertyProvider } from "@/context/PropertyContext";
import { LeadProvider } from "@/context/LeadContext";
import { InvoiceProvider } from "@/context/InvoiceContext";
import { Providers } from "./providers";
import { Toaster } from "sonner";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Trọ Mate - Hệ thống Quản lý & Tìm kiếm Phòng trọ Thông minh AI",
  description: "Nền tảng tìm kiếm và quản lý phòng trọ, căn hộ mini, KTX Sleepbox thông minh tại Việt Nam với trợ lý AI hỗ trợ 24/7.",
  icons: {
    icon: [
      { url: "/logo.jpg", type: "image/jpeg" },
      { url: "/favicon.ico" },
    ],
    shortcut: "/logo.jpg",
    apple: "/logo.jpg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={plusJakartaSans.variable} suppressHydrationWarning>
      <body className="min-h-screen flex flex-col bg-[#f8fafc] text-[#1e293b] font-sans antialiased" suppressHydrationWarning>
        <Providers>
          <AuthProvider>
            <SocketProvider>
              <SavedProvider>
                <ListingProvider>
                  <PropertyProvider>
                    <LeadProvider>
                      <InvoiceProvider>
                        <Header />
                        <main className="flex-1">{children}</main>
                        <Footer />
                        <AIChatPopup />
                        <Toaster richColors position="top-right" closeButton expand={false} />
                      </InvoiceProvider>
                    </LeadProvider>
                  </PropertyProvider>
                </ListingProvider>
              </SavedProvider>
            </SocketProvider>
          </AuthProvider>
        </Providers>
        <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" />
      </body>
    </html>
  );
}
