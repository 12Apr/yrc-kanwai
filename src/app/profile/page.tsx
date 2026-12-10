"use client";

import { useEffect, useState } from "react";
import { CircleHelp, LogOut, ShieldCheck, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { restartTour } from "@/components/tour";
import { useData } from "@/lib/data-context";
import { getSupabase, hasSupabase } from "@/lib/supabase";
import type { IncomeType, Profile } from "@/lib/types";
import { cn, num } from "@/lib/utils";

const SOURCES: { id: IncomeType; label: string }[] = [
  { id: "salary", label: "เงินเดือน" },
  { id: "freelance", label: "งานอิสระ / ฟรีแลนซ์" },
  { id: "selling", label: "ขายของออนไลน์" },
  { id: "interest", label: "ดอกเบี้ย / ปันผล" },
  { id: "rent", label: "ค่าเช่า" },
];

type Account = { name: string; email: string; avatar: string };

function toInt(v: string) {
  return Math.max(0, parseInt(v || "0", 10) || 0);
}

export default function ProfilePage() {
  const { profile, txs, saveProfile, signOut } = useData();
  const [account, setAccount] = useState<Account | null>(null);
  const [p, setP] = useState<Profile>(profile);
  const [monthly, setMonthly] = useState(profile.monthlyIncomeEstimate ? String(profile.monthlyIncomeEstimate) : "");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!hasSupabase) return;
    getSupabase()
      .auth.getUser()
      .then(({ data }) => {
        const u = data.user;
        if (!u) return;
        const m = (u.user_metadata ?? {}) as Record<string, unknown>;
        setAccount({
          name: String(m.full_name ?? m.name ?? ""),
          email: u.email ?? "",
          avatar: String(m.avatar_url ?? m.picture ?? ""),
        });
      })
      .catch(() => {});
  }, []);

  const set = (x: Partial<Profile>) => {
    setP({ ...p, ...x });
    setSaved(false);
  };

  const dirty =
    JSON.stringify({ ...p, monthlyIncomeEstimate: toInt(monthly) }) !== JSON.stringify(profile);

  const firstDate = txs.length ? txs[txs.length - 1].date : null;
  const display = account?.name || account?.email || "ผู้ใช้";

  async function save() {
    setBusy(true);
    try {
      await saveProfile({ ...p, monthlyIncomeEstimate: toInt(monthly) });
      setSaved(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">ข้อมูลผู้ใช้</h1>
        <p className="text-sm text-muted-foreground">บัญชีของคุณ และข้อมูลที่ใช้คำนวณภาษี แก้ได้ทุกเมื่อ</p>
      </div>

      <Card className="rounded-2xl" data-tour="profile-account" data-testid="profile-account">
        <CardContent className="flex items-center gap-4 p-4">
          {account?.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={account.avatar} alt="" referrerPolicy="no-referrer" className="h-16 w-16 shrink-0 rounded-full border object-cover" />
          ) : (
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
              <User className="h-8 w-8" aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold">{display}</p>
            {account?.email && account.name && <p className="truncate text-sm text-muted-foreground">{account.email}</p>}
            <p className="mt-1 text-xs text-muted-foreground">
              เข้าสู่ระบบด้วย Google · ปีภาษี {profile.taxYear}
            </p>
          </div>
        </CardContent>
        <div className="grid grid-cols-2 divide-x border-t text-center">
          <div className="p-3">
            <p className="text-xl font-bold text-primary" data-testid="profile-tx-count">{num(txs.length)}</p>
            <p className="text-xs text-muted-foreground">รายการที่จดไว้</p>
          </div>
          <div className="p-3">
            <p className="text-xl font-bold text-primary">{firstDate ?? "-"}</p>
            <p className="text-xs text-muted-foreground">จดรายการแรกเมื่อ</p>
          </div>
        </div>
      </Card>

      <Card className="rounded-2xl" data-tour="profile-tax" data-testid="profile-tax">
        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-base">ข้อมูลสำหรับคำนวณภาษี</CardTitle>
          <CardDescription>ใช้ประมาณภาษีและค่าลดหย่อนทั่วทั้งแอป</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 p-4 pt-2">
          <div className="space-y-2">
            <Label>รายได้มาจาก</Label>
            <div className="flex flex-wrap gap-2">
              {SOURCES.map((s) => {
                const on = p.sources.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set({ sources: on ? p.sources.filter((x) => x !== s.id) : [...p.sources, s.id] })}
                    className={cn("h-9 rounded-full border px-4 text-sm font-semibold", on ? "border-primary bg-secondary text-primary" : "bg-card text-muted-foreground")}
                  >
                    {on ? "✓ " : ""}
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pf-monthly">รายได้โดยประมาณต่อเดือน (บาท)</Label>
            <Input id="pf-monthly" inputMode="numeric" value={monthly} placeholder="เช่น 30000" onChange={(e) => { setMonthly(e.target.value); setSaved(false); }} />
          </div>

          <div className="space-y-2">
            <Label>สถานะ</Label>
            <div className="grid grid-cols-3 gap-2">
              {([["single", "โสด"], ["married", "สมรส"], ["divorced", "หย่า"]] as const).map(([v, l]) => (
                <button key={v} type="button" onClick={() => set({ marital: v })} className={cn("h-10 rounded-md border text-sm font-semibold", p.marital === v ? "border-primary bg-secondary text-primary" : "bg-card")}>
                  {l}
                </button>
              ))}
            </div>
            {p.marital === "married" && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={p.spouseNoIncome} onChange={(e) => set({ spouseNoIncome: e.target.checked })} className="h-4 w-4" />
                คู่สมรสไม่มีรายได้
              </label>
            )}
          </div>

          <div className="space-y-3">
            <Count label="บุตร (คน)" value={p.children} onChange={(v) => set({ children: v })} />
            <Count label="พ่อแม่ที่เลี้ยงดู (คน)" value={p.parents} onChange={(v) => set({ parents: v })} />
            <Count label="ผู้พิการ/ทุพพลภาพที่ดูแล (คน)" value={p.disabledCare} onChange={(v) => set({ disabledCare: v })} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pf-ss">ประกันสังคมต่อปี (บาท)</Label>
              <Input id="pf-ss" inputMode="numeric" value={p.socialSecurity || ""} placeholder="0" onChange={(e) => set({ socialSecurity: toInt(e.target.value) })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pf-life">เบี้ยประกันชีวิตต่อปี (บาท)</Label>
              <Input id="pf-life" inputMode="numeric" value={p.lifeInsurance || ""} placeholder="0" onChange={(e) => set({ lifeInsurance: toInt(e.target.value) })} />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button onClick={save} disabled={!dirty || busy} data-testid="profile-save">บันทึกการเปลี่ยนแปลง</Button>
            {saved && !dirty && <span className="text-sm font-semibold text-primary" data-testid="profile-saved">บันทึกแล้ว</span>}
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardContent className="space-y-3 p-4">
          <div className="flex gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
            <p>ข้อมูลของคุณเห็นได้เฉพาะคุณ เราไม่เก็บเลขบัตรประชาชนหรือเลขบัญชีธนาคาร</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={restartTour}>
              <CircleHelp className="h-4 w-4" aria-hidden /> ดูทัวร์แนะนำ
            </Button>
            <Button variant="outline" size="sm" onClick={signOut} data-testid="profile-signout">
              <LogOut className="h-4 w-4" aria-hidden /> ออกจากระบบ
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Count({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between">
      <Label>{label}</Label>
      <div className="flex items-center gap-2">
        <Button type="button" size="icon" variant="outline" onClick={() => onChange(Math.max(0, value - 1))} aria-label="ลด">−</Button>
        <span className="w-6 text-center font-semibold">{value}</span>
        <Button type="button" size="icon" variant="outline" onClick={() => onChange(value + 1)} aria-label="เพิ่ม">+</Button>
      </div>
    </div>
  );
}