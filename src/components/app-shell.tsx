"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calculator, ClipboardCheck, Home, ListChecks, LogOut, Wallet } from "lucide-react";
import { useData } from "@/lib/data-context";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const NAV = [
  { href: "/", label: "หน้าแรก", icon: Home },
  { href: "/piles", label: "กองเงิน", icon: Wallet },
  { href: "/calculator", label: "คำนวณภาษี", icon: Calculator },
  { href: "/transactions", label: "รายการ", icon: ListChecks },
  { href: "/checklist", label: "เตรียมยื่น", icon: ClipboardCheck },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { mode, ready, signOut } = useData();
  const bare = path === "/login" || path === "/onboarding";

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 pb-24 pt-4">
      <header className="mb-4 flex items-center justify-between">
        <Link href="/" className="text-lg font-bold text-primary">
          รู้ก่อนยื่น <span className="text-warm">กันไว้ก่อนจ่าย</span>
        </Link>
        <div className="flex items-center gap-2">
          {mode === "local" && <Badge variant="warm">โหมดเดโม</Badge>}
          {!bare && mode === "supabase" && (
            <button onClick={signOut} aria-label="ออกจากระบบ" className="text-muted-foreground hover:text-foreground">
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {ready ? children : <p className="py-20 text-center text-muted-foreground">กำลังโหลด…</p>}

      {!bare && (
        <nav className="fixed inset-x-0 bottom-0 z-10 border-t bg-card/95 backdrop-blur">
          <ul className="mx-auto flex max-w-3xl">
            {NAV.map(({ href, label, icon: Icon }) => (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  className={cn(
                    "flex flex-col items-center gap-0.5 py-2.5 text-xs font-semibold",
                    path === href ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  <Icon className="h-5 w-5" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}