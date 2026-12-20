import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { InventoryProvider } from "@/context/InventoryContext";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "StockFlow — Multi-Store Inventory Management Dashboard",
  description:
    "Multi-store inventory management dashboard with industry presets, expiry alerts, stock movements, CSV reports, and a PIN-protected Owner Dashboard.",
  openGraph: {
    title: "StockFlow — Multi-Store Inventory Management Dashboard",
    description:
      "Multi-store inventory management dashboard with industry presets, expiry alerts, stock movements, CSV reports, and a PIN-protected Owner Dashboard.",
    type: "website",
    siteName: "StockFlow",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <InventoryProvider>
          <AppShell>{children}</AppShell>
        </InventoryProvider>
      </body>
    </html>
  );
}
