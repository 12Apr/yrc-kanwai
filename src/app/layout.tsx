import type { Metadata, Viewport } from "next";
import "@fontsource/sarabun/thai-400.css";
import "@fontsource/sarabun/thai-600.css";
import "@fontsource/sarabun/thai-700.css";
import "@fontsource/sarabun/latin-400.css";
import "@fontsource/sarabun/latin-600.css";
import "@fontsource/sarabun/latin-700.css";
import "./globals.css";
import { DataProvider } from "@/lib/data-context";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = {
  title: "กันไว้ - รู้ก่อนยื่น กันไว้ก่อนจ่าย",
  description: "จด - แยก - กัน: เห็นเงินที่ใช้ได้จริงหลังกันภาษี",
  icons: { icon: "/logo.png", apple: "/logo.png" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body>
        <DataProvider>
          <AppShell>{children}</AppShell>
        </DataProvider>
      </body>
    </html>
  );
}