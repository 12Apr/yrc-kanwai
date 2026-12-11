"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CircleHelp, LogOut, ShieldCheck, User } from "lucide-react";
import { BouncingDots } from "@/components/ui/bouncing-dots";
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

function taxFields(x: Profile) {
  return {
    sources: x.sources,
    marital: x.marital,
    spouseNoIncome: x.spouseNoIncome,
    children: x.children,
    parents: x.parents,
    disabledCare: x.disabledCare,
    socialSecurity: x.socialSecurity,
    lifeInsurance: x.lifeInsurance,
  };
}

function toAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const size = 192;
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("canvas"));
        return;
      }
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image"));
    };
    img.src = url;
  });
}

export default function ProfilePage() {
  const { profile, txs, saveProfile, signOut } = useData();
  const [account, setAccount] = useState<Account | null>(null);
  const [p, setP] = useState<Profile>(profile);
  const [monthly, setMonthly] = useState(profile.monthlyIncomeEstimate ? String(profile.monthlyIncomeEstimate) : "");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(profile.displayName);
  const [avatar, setAvatar] = useState(profile.avatar);
  const [accSaved, setAccSaved] = useState(false);
  const [accBusy, setAccBusy] = useState(false);
  const [accErr, setAccErr] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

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
    JSON.stringify({ ...taxFields(p), monthlyIncomeEstimate: toInt(monthly) }) !==
    JSON.stringify({ ...taxFields(profile), monthlyIncomeEstimate: profile.monthlyIncomeEstimate });

  const accDirty = name.trim() !== profile.displayName || avatar !== profile.avatar;
  const firstDate = txs.length ? txs[txs.length - 1].date : null;
  const shownAvatar = avatar || account?.avatar || "";

  async function save() {
    setBusy(true);
    try {
      await saveProfile({ ...profile, ...taxFields(p), monthlyIncomeEstimate: toInt(monthly) });
      setSaved(true);
    } finally {
      setBusy(false);
    }
  }

  async function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setAccErr("เลือกได้เฉพาะไฟล์รูปภาพ");
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      setAccErr("ไฟล์ใหญ่เกินไป เลือกรูปที่เล็กกว่า 10 MB");
      return;
    }
    try {
      setAvatar(await toAvatar(f));
      setAccErr("");
      setAccSaved(false);
    } catch {
      setAccErr("อ่านรูปนี้ไม่ได้ ลองรูปอื่น");
    }
  }

  async function saveAccount() {
    setAccBusy(true);
    try {
      await saveProfile({ ...profile, displayName: name.trim(), avatar });
      setName(name.trim());
      setAccSaved(true);
    } finally {
      setAccBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">ข้อมูลผู้ใช้</h1>
        <p className="text-sm text-muted-foreground">บัญชีของคุณ และข้อมูลที่ใช้คำนวณภาษี แก้ได้ทุกเมื่อ</p>
      </div>

      <Card className="rounded-2xl" data-tour="profile-account" data-testid="profile-account">
        <CardContent className="space-y-4 p-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="เปลี่ยนรูปโปรไฟล์"
              data-testid="profile-avatar-btn"
              className="relative h-20 w-20 shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {shownAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={shownAvatar} alt="" referrerPolicy="no-referrer" className="h-20 w-20 rounded-full border object-cover" />
              ) : (
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-secondary text-primary">
                  <User className="h-9 w-9" aria-hidden />
                </span>
              )}
              <span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground">
                <Camera className="h-3.5 w-3.5" aria-hidden />
              </span>
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickFile} data-testid="profile-file" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Label htmlFor="pf-name">ชื่อที่แสดง</Label>
              <Input
                id="pf-name"
                value={name}
                maxLength={40}
                placeholder={account?.name || "ใส่ชื่อของคุณ"}
                onChange={(e) => {
                  setName(e.target.value);
                  setAccSaved(false);
                }}
              />
              {account?.email && <p className="truncate text-xs text-muted-foreground">{account.email}</p>}
            </div>
          </div>
          {avatar && (
            <button
              type="button"
              className="text-xs font-semibold text-primary underline"
              onClick={() => {
                setAvatar("");
                setAccSaved(false);
              }}
            >
              ใช้รูปจาก Google แทน
            </button>
          )}
          {accErr && <p className="text-xs text-destructive" role="alert">{accErr}</p>}
          <div className="flex items-center gap-3">
            <Button onClick={saveAccount} disabled={!accDirty || accBusy} data-testid="profile-account-save">
              {accBusy ? <><BouncingDots className="text-primary-foreground" label="กำลังบันทึก" /> กำลังบันทึก</> : "บันทึกโปรไฟล์"}
            </Button>
            {accSaved && !accDirty && <span className="text-sm font-semibold text-primary" data-testid="profile-account-saved">บันทึกแล้ว</span>}
          </div>
          <p className="text-xs text-muted-foreground">เข้าสู่ระบบด้วย Google · ปีภาษี {profile.taxYear}</p>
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
            <Button onClick={save} disabled={!dirty || busy} data-testid="profile-save">
              {busy ? <><BouncingDots className="text-primary-foreground" label="กำลังบันทึก" /> กำลังบันทึก</> : "บันทึกการเปลี่ยนแปลง"}
            </Button>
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