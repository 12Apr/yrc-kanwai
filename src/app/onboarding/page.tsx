"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BouncingDots } from "@/components/ui/bouncing-dots";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { useData } from "@/lib/data-context";
import { calculateTax } from "@/lib/tax/calculateTax";
import { DEFAULT_PROFILE, type IncomeType, type Profile } from "@/lib/types";
import { cn, num } from "@/lib/utils";

const SOURCES: { id: IncomeType; label: string }[] = [
  { id: "salary", label: "เงินเดือน" },
  { id: "freelance", label: "งานอิสระ / ฟรีแลนซ์" },
  { id: "selling", label: "ขายของออนไลน์" },
  { id: "interest", label: "ดอกเบี้ย / ปันผล" },
  { id: "rent", label: "ค่าเช่า" },
];

const TOTAL = 5;

export default function Onboarding() {
  const router = useRouter();
  const { saveProfile, loadDemo } = useData();
  const [step, setStep] = useState(1);
  const [p, setP] = useState<Profile>({ ...DEFAULT_PROFILE, sources: [] });
  const [monthly, setMonthly] = useState("");
  const [withheldPct, setWithheldPct] = useState("0");
  const [busy, setBusy] = useState(false);

  const set = (x: Partial<Profile>) => setP({ ...p, ...x });
  const numField = (v: string) => Math.max(0, parseInt(v || "0", 10) || 0);

  const preview = useMemo(() => {
    const m = numField(monthly) * 12;
    if (!m) return null;
    const share = (t: IncomeType) => (p.sources.includes(t) ? 1 : 0);
    const n = Math.max(1, p.sources.length);
    const per = m / n;
    const r = calculateTax(
      {
        salary: per * share("salary"),
        freelance: per * (share("freelance") || (p.sources.length === 0 ? 1 : 0)),
        selling: per * share("selling"),
        interest: per * share("interest"),
        rent: per * share("rent"),
        sellingMode: p.sellingExpenseMode,
        deductions: {
          married: p.marital === "married",
          spouseNoIncome: p.spouseNoIncome,
          children: p.children,
          parents: p.parents,
          disabledCare: p.disabledCare,
          socialSecurity: p.socialSecurity,
          lifeInsurance: p.lifeInsurance,
          other: 0,
        },
        withheld: (m * (parseFloat(withheldPct) || 0)) / 100,
      },
      p.taxYear,
    );
    return r;
  }, [monthly, withheldPct, p]);

  async function finish() {
    if (busy) return;
    setBusy(true);
    try {
      await saveProfile({ ...p, onboarded: true, monthlyIncomeEstimate: numField(monthly) });
      router.replace("/");
    } catch {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>ขั้นที่ {step} จาก {TOTAL}</span>
          <button className="underline" onClick={async () => { await loadDemo(); router.replace("/"); }}>
            ข้าม และใช้ข้อมูลตัวอย่าง
          </button>
        </div>
        <Progress value={(step / TOTAL) * 100} />
      </div>

      <Card>
        {step === 1 && (
          <>
            <CardHeader>
              <CardTitle>รายได้ของคุณมาจากไหนบ้าง</CardTitle>
              <CardDescription>เลือกได้หลายข้อ ใช้เพื่อแยกประเภทเงินเข้าให้ถูกต้อง</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2">
              {SOURCES.map((s) => {
                const on = p.sources.includes(s.id);
                return (
                  <button
                    key={s.id}
                    onClick={() => set({ sources: on ? p.sources.filter((x) => x !== s.id) : [...p.sources, s.id] })}
                    className={cn("h-12 rounded-md border px-4 text-left font-semibold", on ? "border-primary bg-secondary text-primary" : "bg-card")}
                    aria-pressed={on}
                  >
                    {on ? "✓ " : ""}
                    {s.label}
                  </button>
                );
              })}
            </CardContent>
          </>
        )}

        {step === 2 && (
          <>
            <CardHeader>
              <CardTitle>สถานะของคุณ</CardTitle>
              <CardDescription>มีผลต่อค่าลดหย่อนคู่สมรส</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {([["single", "โสด"], ["married", "สมรส"], ["divorced", "หย่า"]] as const).map(([v, l]) => (
                  <button key={v} onClick={() => set({ marital: v })} className={cn("h-11 rounded-md border font-semibold", p.marital === v ? "border-primary bg-secondary text-primary" : "bg-card")}>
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
            </CardContent>
          </>
        )}

        {step === 3 && (
          <>
            <CardHeader>
              <CardTitle>ครอบครัวที่คุณดูแล</CardTitle>
              <CardDescription>ใส่ 0 ถ้าไม่มี แก้ภายหลังได้</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              <Count label="บุตร (คน)" value={p.children} onChange={(v) => set({ children: v })} />
              <Count label="พ่อแม่ที่เลี้ยงดู (คน)" value={p.parents} onChange={(v) => set({ parents: v })} />
              <Count label="ผู้พิการ/ทุพพลภาพที่ดูแล (คน)" value={p.disabledCare} onChange={(v) => set({ disabledCare: v })} />
            </CardContent>
          </>
        )}

        {step === 4 && (
          <>
            <CardHeader>
              <CardTitle>รายได้โดยประมาณต่อเดือน</CardTitle>
              <CardDescription>ใช้โชว์ประมาณภาษีทันที ไม่ต้องแม่นยำ ระบบจะปรับตามที่คุณจดจริง</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="mi">รายได้ต่อเดือน (บาท)</Label>
                <Input id="mi" inputMode="numeric" value={monthly} onChange={(e) => setMonthly(e.target.value)} placeholder="เช่น 30000" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wh">ถูกหักภาษี ณ ที่จ่ายประมาณกี่ % (ถ้าไม่ถูกหักใส่ 0)</Label>
                <Input id="wh" inputMode="decimal" value={withheldPct} onChange={(e) => setWithheldPct(e.target.value)} />
              </div>
            </CardContent>
          </>
        )}

        {step === 5 && (
          <>
            <CardHeader>
              <CardTitle>ลดหย่อนที่มีอยู่แล้ว</CardTitle>
              <CardDescription>ใส่เฉพาะที่รู้ยอด ข้ามได้ (ใส่ 0)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Money label="ประกันสังคมต่อปี (บาท)" value={p.socialSecurity} onChange={(v) => set({ socialSecurity: v })} />
              <Money label="เบี้ยประกันชีวิตต่อปี (บาท)" value={p.lifeInsurance} onChange={(v) => set({ lifeInsurance: v })} />
              {preview && (
                <div className="rounded-md bg-secondary p-3 text-sm" data-testid="onb-preview">
                  <p className="font-semibold text-primary">ประมาณภาษีปีนี้ของคุณ</p>
                  <p className="text-2xl font-bold">≈ {num(preview.payable)} บาท</p>
                  <p className="text-xs text-muted-foreground">
                    จากรายได้ {num(preview.assessable)} บาท/ปี · ประมาณการ ไม่ใช่คำปรึกษาภาษี
                  </p>
                </div>
              )}
            </CardContent>
          </>
        )}

        <div className="flex justify-between gap-2 p-5 pt-0">
          <Button variant="outline" onClick={() => setStep(step - 1)} disabled={step === 1}>ย้อนกลับ</Button>
          {step < TOTAL ? (
            <Button onClick={() => setStep(step + 1)} disabled={step === 1 && p.sources.length === 0}>ถัดไป</Button>
          ) : (
            <Button onClick={finish} disabled={busy}>
              {busy ? <><BouncingDots className="text-primary-foreground" label="กำลังเริ่ม" /> กำลังเริ่ม</> : "เริ่มใช้งาน"}
            </Button>
          )}
        </div>
      </Card>
      <p className="text-center text-xs text-muted-foreground">เราไม่ขอเลขบัตรประชาชน หรือเลขบัญชีธนาคาร</p>
    </div>
  );
}

function Count({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between">
      <Label>{label}</Label>
      <div className="flex items-center gap-2">
        <Button size="icon" variant="outline" onClick={() => onChange(Math.max(0, value - 1))} aria-label="ลด">−</Button>
        <span className="w-6 text-center font-semibold">{value}</span>
        <Button size="icon" variant="outline" onClick={() => onChange(value + 1)} aria-label="เพิ่ม">+</Button>
      </div>
    </div>
  );
}

function Money({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input inputMode="numeric" value={value || ""} placeholder="0" onChange={(e) => onChange(Math.max(0, parseInt(e.target.value || "0", 10) || 0))} />
    </div>
  );
}