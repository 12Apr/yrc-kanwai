"use client";

import { useState } from "react";
import { BarChart3, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { BouncingDots } from "@/components/ui/bouncing-dots";
import { getSupabase, hasSupabase } from "@/lib/supabase";

const FEATURES = [
  { icon: ShieldCheck, text: "ข้อมูลของคุณเห็นได้เฉพาะคุณ ไม่ขอเลขบัตรหรือเลขบัญชี" },
  { icon: Sparkles, text: "พิมพ์ภาษาคน น้องกันช่วยแยกรายรับ-รายจ่ายให้" },
  { icon: Wallet, text: "รู้เงินที่ใช้ได้จริง และกันเงินภาษีไว้ล่วงหน้า" },
];

function Brand({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className={`flex h-11 w-11 items-center justify-center rounded-xl shadow-sm ${light ? "bg-white text-primary" : "bg-primary text-primary-foreground"}`}>
        <BarChart3 className="h-6 w-6" aria-hidden />
      </span>
      <span className={`text-xl font-bold ${light ? "text-white" : "text-primary"}`}>
        กันไว้ <span className={light ? "text-amber-300" : "text-warm"}>KanWai</span>
      </span>
    </div>
  );
}

export default function LoginPage() {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [agree, setAgree] = useState(false);

  async function google() {
    if (!agree) return;
    setBusy(true);
    setMsg("");
    const { error } = await getSupabase().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/login` },
    });
    if (error) {
      setBusy(false);
      setMsg(error.message);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#12755a] via-[#0e5a45] to-[#0a3f31] p-10 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/5" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-white/5" aria-hidden />
        <div className="relative"><Brand light /></div>
        <div className="relative max-w-lg space-y-6">
          <h2 className="text-4xl font-bold leading-tight">รู้ก่อนยื่น<br />กันไว้ก่อนจ่าย</h2>
          <p className="text-white/80">จดรายการ แยกประเภท และกันเงินภาษีไว้ในที่เดียว เห็นเงินที่ใช้ได้จริงทุกวัน</p>
          <ul className="space-y-4">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/60">© KanWai</p>
      </aside>

      {}
      <main className="flex flex-col items-center justify-center bg-background px-5 py-10">
        <div className="mb-8 lg:hidden"><Brand /></div>
        {!hasSupabase ? (
          <div className="w-full max-w-sm space-y-2 rounded-2xl border bg-card p-5 text-sm">
            <h1 className="text-base font-bold">ยังไม่ได้ตั้งค่าการเข้าสู่ระบบ</h1>
            <p className="text-muted-foreground">ไม่พบ NEXT_PUBLIC_SUPABASE_URL หรือ NEXT_PUBLIC_SUPABASE_ANON_KEY ใน .env.local (ต้องขึ้นต้นด้วย NEXT_PUBLIC_ และอยู่ในโฟลเดอร์รากของโปรเจกต์) แล้วปิดและรัน npm run dev ใหม่</p>
          </div>
        ) : (
          <div className="w-full max-w-sm space-y-5">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold">เข้าสู่ระบบ</h1>
              <p className="text-sm text-muted-foreground">ใช้บัญชี Google ข้อมูลของคุณเก็บในฐานข้อมูลและใช้ต่อได้ทุกอุปกรณ์</p>
            </div>

            <button
              type="button"
              onClick={google}
              disabled={busy || !agree}
              data-testid="google-login"
              className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border bg-card text-sm font-semibold shadow-sm transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden>
                          <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
                          <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                          <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
                        </svg>
              {busy ? <><BouncingDots className="text-primary" label="กำลังพาไปหน้า Google" /> กำลังพาไปหน้า Google</> : "เข้าสู่ระบบด้วย Google"}
            </button>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border bg-card p-3 text-xs text-muted-foreground">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} data-testid="login-agree" className="mt-0.5 h-4 w-4 shrink-0 accent-[hsl(var(--primary))]" />
              <span>ฉันได้อ่านและยอมรับให้เก็บข้อมูลรายรับ-รายจ่ายที่ฉันกรอก เพื่อใช้คำนวณและวางแผนภาษีในแอปนี้ ตัวเลขเป็นการประมาณการ ไม่ใช่คำปรึกษาภาษี</span>
            </label>

            {msg && <p className="text-sm text-destructive" role="alert">{msg}</p>}
            <p className="text-xs text-muted-foreground">เราไม่ขอเลขบัตรประชาชนหรือเลขบัญชีธนาคาร ได้เฉพาะอีเมลและชื่อจากบัญชี Google เพื่อแยกข้อมูลของแต่ละคน</p>
          </div>
        )}
      </main>
    </div>
  );
}