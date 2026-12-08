"use client";

import { BouncingDots, PageLoading } from "@/components/ui/bouncing-dots";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, ClipboardCheck, Home, ListChecks, LogOut, Wallet } from "lucide-react";
import { useData } from "@/lib/data-context";
import { cn } from "@/lib/utils";
import { ChatWidget } from "@/components/chat-widget";

const NAV = [
  { href: "/", label: "หน้าแรก", icon: Home },
  { href: "/piles", label: "วางแผนการเงิน", icon: Wallet },
  { href: "/transactions", label: "รายการ", icon: ListChecks },
  { href: "/filings", label: "เตรียมยื่น", icon: ClipboardCheck },
];

const TITLES: Record<string, string> = {
  "/": "หน้าแรก",
  "/piles": "วางแผนการเงิน",
  "/transactions": "รายการ",
  "/filings": "เตรียมยื่น",
  "/checklist": "เตรียมยื่น",
};

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <BarChart3 className="h-5 w-5" aria-hidden />
      </span>
      <span className="leading-tight">
        <span className="block text-lg font-bold text-primary">
          กันไว้ <span className="text-warm">KanWai</span>
        </span>
        <span className="block text-[11px] text-muted-foreground">รู้ก่อนยื่น กันไว้ก่อนจ่าย</span>
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { ready, signOut } = useData();
  const bare = path === "/login" || path === "/onboarding";
  const isActive = (href: string) => path === href || (href === "/filings" && path === "/checklist");
  const title = TITLES[path] ?? "";

  if (bare) {
    return (
      <div className="mx-auto min-h-screen max-w-3xl px-4 pb-24 pt-4">
        {ready ? children : <PageLoading />}
      </div>
    );
  }

  return (
    <div className="min-h-screen md:pl-60">
      {/* แถบเมนูด้านข้าง (จอกว้าง) */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r bg-card md:flex" data-testid="sidebar">
        <div className="px-4 py-5">
          <Brand />
        </div>
        <p className="px-5 pb-2 text-xs font-semibold text-muted-foreground">เมนูจัดการเงิน</p>
        <nav className="flex-1 space-y-1 px-3">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                isActive(href) ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              <Icon className="h-5 w-5" aria-hidden />
              <span className="flex-1">{label}</span>
              {isActive(href) && <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />}
            </Link>
          ))}
        </nav>
        <div className="border-t p-3">
          <button onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground">
            <LogOut className="h-5 w-5" aria-hidden /> ออกจากระบบ
          </button>
        </div>
      </aside>

      {/* แถบบน (จอกว้าง) */}
      <div className="sticky top-0 z-10 hidden h-14 items-center border-b bg-background/90 px-8 backdrop-blur md:flex">
        <p className="text-sm text-muted-foreground">
          จัดการเงิน <span className="mx-1">/</span> <span className="font-semibold text-foreground">{title}</span>
        </p>
      </div>

      <div className="mx-auto max-w-3xl px-4 pb-24 pt-4 md:max-w-6xl md:px-8 md:pb-10 md:pt-6">
        {/* หัวมือถือ */}
        <header className="mb-4 flex items-center justify-between md:hidden">
          <Brand />
          <button onClick={signOut} aria-label="ออกจากระบบ" className="text-muted-foreground hover:text-foreground">
            <LogOut className="h-4 w-4" />
          </button>
        </header>

        {ready ? (
          <div className={path === "/" ? "" : "md:max-w-4xl"}>{children}</div>
        ) : (
          <PageLoading />
        )}
      </div>

      {ready && <ChatWidget />}

      {/* เมนูล่าง (มือถือ) */}
      <nav className="fixed inset-x-0 bottom-0 z-10 border-t bg-card/95 backdrop-blur md:hidden">
        <ul className="mx-auto flex max-w-3xl">
          {NAV.map(({ href, label, icon: Icon }) => (
            <li key={href} className="flex-1">
              <Link
                href={href}
                className={cn("flex flex-col items-center gap-0.5 py-2.5 text-xs font-semibold", isActive(href) ? "text-primary" : "text-muted-foreground")}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}