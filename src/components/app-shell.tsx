"use client";

import { BouncingDots, PageLoading } from "@/components/ui/bouncing-dots";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardCheck, CircleHelp, Home, ListChecks, LogOut, UserRound, Wallet } from "lucide-react";
import { useData } from "@/lib/data-context";
import { cn } from "@/lib/utils";
import { ChatWidget } from "@/components/chat-widget";
import { Tour, restartTour } from "@/components/tour";

const NAV = [
  { href: "/", label: "หน้าแรก", icon: Home },
  { href: "/piles", label: "วางแผนการเงิน", icon: Wallet },
  { href: "/transactions", label: "รายการ", icon: ListChecks },
  { href: "/filings", label: "เตรียมยื่น", icon: ClipboardCheck },
  { href: "/profile", label: "ข้อมูลผู้ใช้", icon: UserRound },
];

const TITLES: Record<string, string> = {
  "/": "หน้าแรก",
  "/piles": "วางแผนการเงิน",
  "/transactions": "รายการ",
  "/filings": "เตรียมยื่น",
  "/checklist": "เตรียมยื่น",
  "/profile": "ข้อมูลผู้ใช้",
};

function Busy() {
  const { saving, blocking } = useData();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!saving) {
      setShow(false);
      return;
    }
    const t = setTimeout(() => setShow(true), 250);
    return () => clearTimeout(t);
  }, [saving]);

  return (
    <>
      {show && (
        <>
          <div className="fixed inset-x-0 top-0 z-[90] h-1 animate-pulse bg-primary" data-testid="saving-bar" aria-hidden />
          <div className="fixed left-1/2 top-3 z-[90] flex -translate-x-1/2 items-center gap-2 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground shadow-lg" role="status" data-testid="saving-pill">
            <BouncingDots className="[&>span]:h-1.5 [&>span]:w-1.5" label="กำลังบันทึก" /> กำลังบันทึก
          </div>
        </>
      )}
      {blocking && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-background/80 backdrop-blur-sm" role="alert" data-testid="blocking-overlay">
          <PageLoading text={blocking} />
        </div>
      )}
    </>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <Image src="/logo.png" alt="กันไว้" width={40} height={40} priority className="h-10 w-10 rounded-xl shadow-sm" />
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
  const { ready, signOut, redirecting } = useData();
  const bare = path === "/login" || path === "/onboarding";
  const isActive = (href: string) => path === href || (href === "/filings" && path === "/checklist");
  const title = TITLES[path] ?? "";

  if (path === "/login") {
    if (ready && !redirecting) return <>{children}</>;
    return (
      <div className="flex min-h-screen items-center justify-center">
        <PageLoading text={redirecting ? "กำลังเข้าสู่ระบบ" : "กำลังโหลด"} />
      </div>
    );
  }

  if (bare) {
    return (
      <div className="mx-auto min-h-screen max-w-3xl px-4 pb-24 pt-4">
        {ready ? children : <PageLoading />}
        {ready && <Busy />}
      </div>
    );
  }

  return (
    <div className="min-h-screen md:pl-60">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r bg-card md:flex" data-testid="sidebar">
        <div className="px-4 py-5">
          <Brand />
        </div>
        <p className="px-5 pb-2 text-xs font-semibold text-muted-foreground">เมนูจัดการเงิน</p>
        <nav className="flex-1 space-y-1 px-3" data-tour="nav">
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
          <button onClick={restartTour} data-testid="tour-restart" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground">
            <CircleHelp className="h-5 w-5" aria-hidden /> ดูทัวร์แนะนำ
          </button>
          <button onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground">
            <LogOut className="h-5 w-5" aria-hidden /> ออกจากระบบ
          </button>
        </div>
      </aside>

      <div className="sticky top-0 z-10 hidden h-14 items-center border-b bg-background/90 px-8 backdrop-blur md:flex">
        <p className="text-sm text-muted-foreground">
          จัดการเงิน <span className="mx-1">/</span> <span className="font-semibold text-foreground">{title}</span>
        </p>
      </div>

      <div className="mx-auto max-w-3xl px-4 pb-24 pt-4 md:max-w-6xl md:px-8 md:pb-10 md:pt-6">
        <header className="mb-4 flex items-center justify-between md:hidden">
          <Brand />
          <div className="flex items-center gap-3">
            <button onClick={restartTour} aria-label="ดูทัวร์แนะนำ" className="text-muted-foreground hover:text-foreground">
              <CircleHelp className="h-4 w-4" />
            </button>
            <button onClick={signOut} aria-label="ออกจากระบบ" className="text-muted-foreground hover:text-foreground">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {ready ? (
          <div className={path === "/" ? "" : "md:max-w-4xl"}>{children}</div>
        ) : (
          <PageLoading />
        )}
      </div>

      {ready && <Busy />}
      {ready && <ChatWidget />}
      {ready && <Tour />}

      <nav className="fixed inset-x-0 bottom-0 z-10 border-t bg-card/95 backdrop-blur md:hidden" data-tour="nav">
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