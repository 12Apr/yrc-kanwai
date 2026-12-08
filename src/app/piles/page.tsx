"use client";

import { BouncingDots, PageLoading } from "@/components/ui/bouncing-dots";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Car,
  Coffee,
  Film,
  GraduationCap,
  HeartPulse,
  Home,
    MoreHorizontal,
  PiggyBank,
  Plus,
  ShieldCheck,
  Pointer,
  Receipt,
  ShoppingBag,
  Sparkles,
  Wallet,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { useData } from "@/lib/data-context";
import { estimateYear, monthSummary, todayStr } from "@/lib/tax/estimate";
import { buildPiles, totalMonthly, type PlanItem } from "@/lib/plan";
import { EXPENSE_CATEGORIES, type Pile } from "@/lib/types";
import { baht, cn, num } from "@/lib/utils";

const COLORS = ["#0f766e", "#d97706", "#2563eb", "#9333ea", "#db2777", "#65a30d", "#0891b2", "#ea580c"];
const PRESETS = ["ค่าใช้จ่ายประจำ", "เงินฉุกเฉิน", "เก็บเงินออม", "ลงทุน", "เที่ยว/ของรางวัล", "ให้ครอบครัว"];

const uid = () => Math.random().toString(36).slice(2, 9);

const CORE_CATS = ["อาหาร", "ที่พัก", "บิล/สาธารณูปโภค", "เดินทาง"];
const CAT: Record<string, { icon: LucideIcon; desc: string; tint: string }> = {
  "อาหาร": { icon: Coffee, desc: "มื้ออาหารและเครื่องดื่ม", tint: "bg-orange-50" },
  "ที่พัก": { icon: Home, desc: "ค่าเช่าและที่อยู่อาศัย", tint: "bg-emerald-50" },
  "บิล/สาธารณูปโภค": { icon: Zap, desc: "ค่าน้ำ ค่าไฟ และอินเทอร์เน็ต", tint: "bg-sky-50" },
  "เดินทาง": { icon: Car, desc: "ค่าเดินทางและน้ำมัน", tint: "bg-violet-50" },
  "ช้อปปิ้ง": { icon: ShoppingBag, desc: "ของใช้และช้อปปิ้ง", tint: "bg-pink-50" },
  "สุขภาพ": { icon: HeartPulse, desc: "ค่ารักษาและดูแลสุขภาพ", tint: "bg-rose-50" },
  "บันเทิง": { icon: Film, desc: "ความบันเทิงและพักผ่อน", tint: "bg-fuchsia-50" },
  "ต้นทุนงาน": { icon: Briefcase, desc: "ต้นทุนที่ใช้ทำงาน", tint: "bg-amber-50" },
  "ลงทุน/ออม": { icon: PiggyBank, desc: "เงินออมและการลงทุน", tint: "bg-teal-50" },
  "อื่น ๆ": { icon: MoreHorizontal, desc: "รายจ่ายอื่น ๆ", tint: "bg-slate-100" },
};

const PILE_ICONS: [RegExp, LucideIcon][] = [
  [/อยู่อาศัย|ห้อง|เช่า|ที่พัก|บ้าน/, Home],
  [/อาหาร|ข้าว|กาแฟ/, Coffee],
  [/เน็ต|ไฟ|น้ำ|สาธารณูปโภค|บิล/, Zap],
  [/เดินทาง|น้ำมัน|รถ/, Car],
  [/ศึกษา|เรียน|เทอม/, GraduationCap],
  [/ออม|ลงทุน/, PiggyBank],
  [/ฉุกเฉิน|ภาษี/, ShieldCheck],
  [/สุขภาพ|รักษา/, HeartPulse],
  [/เที่ยว|บันเทิง|รางวัล/, Film],
  [/ช้อป/, ShoppingBag],
];
const pileIcon = (name: string): LucideIcon => PILE_ICONS.find(([re]) => re.test(name))?.[1] ?? Wallet;

function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
      <Icon className="h-5 w-5" aria-hidden />
    </span>
  );
}

export default function PilesPage() {
  const { txs, profile, saveProfile } = useData();
  const today = useMemo(() => new Date(), []);
  const month = todayStr(today).slice(0, 7);
  const est = useMemo(() => estimateYear(txs, profile, today), [txs, profile, today]);
  const m = useMemo(() => monthSummary(txs, est, month), [txs, est, month]);

  const cats = useMemo(() => {
    const monthExp = txs.filter((t) => t.kind === "expense" && t.date.startsWith(month));
    const total = monthExp.reduce((a, t) => a + t.amount, 0);
    return EXPENSE_CATEGORIES.map((name) => {
      const list = monthExp.filter((t) => t.category === name);
      const amount = list.reduce((a, t) => a + t.amount, 0);
      return { name: name as string, count: list.length, amount, share: total > 0 ? (amount / total) * 100 : 0 };
    }).filter((c) => CORE_CATS.includes(c.name) || c.count > 0)
      .sort((a, b) => CORE_CATS.indexOf(a.name) - CORE_CATS.indexOf(b.name) || b.amount - a.amount);
  }, [txs, month]);

  const [piles, setPiles] = useState<Pile[]>(profile.piles ?? []);
  const [baseMode, setBaseMode] = useState(profile.pileBase ?? "usable");
  const [custom, setCustom] = useState(String(profile.pileCustomBase || ""));
  const [editBase, setEditBase] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [newValue, setNewValue] = useState("");
  const [newMode, setNewMode] = useState<Pile["mode"]>("amount");
  const [income, setIncome] = useState(String(profile.monthlyIncomeEstimate || ""));
  const [plan, setPlan] = useState("");
  const [planBusy, setPlanBusy] = useState(false);
  const [planMsg, setPlanMsg] = useState<{ items: PlanItem[]; ai: boolean } | null>(null);
  const [planErr, setPlanErr] = useState("");

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      saveProfile({ ...profile, piles, pileBase: baseMode, pileCustomBase: parseFloat(custom) || 0, monthlyIncomeEstimate: parseFloat(income.replace(/,/g, "")) || 0 });
    }, 500);
    return () => clearTimeout(t);
  }, [piles, baseMode, custom, income]); // eslint-disable-line react-hooks/exhaustive-deps

  const base = baseMode === "custom" ? Math.max(0, parseFloat(custom.replace(/,/g, "")) || 0) : baseMode === "cashIn" ? m.cashIn : Math.max(0, m.usable);
  const taxPile = baseMode === "cashIn" ? m.reserve : 0; // ฐานเงินเข้า: กันภาษีก่อนเป็นกองแรกอัตโนมัติ

  const rows = piles.map((p, i) => ({
    ...p,
    amount: p.mode === "percent" ? (base * p.value) / 100 : p.value,
    color: COLORS[(i + 1) % COLORS.length],
  }));
  const allocated = rows.reduce((a, r) => a + r.amount, 0) + taxPile;
  const left = base - allocated;
  const over = left < -0.5;

  const incomeNum = Math.max(0, parseFloat(income.replace(/,/g, "")) || 0);

  async function makePlan() {
    const text = plan.trim();
    if (!text || planBusy) return;
    setPlanBusy(true);
    setPlanErr("");
    setPlanMsg(null);
    try {
      const res = await fetch("/api/plan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
      const data = (await res.json()) as { items?: PlanItem[]; source?: string };
      if (!res.ok || !data.items?.length) {
        setPlanErr("ยังอ่านไม่เจอรายการที่มีจำนวนเงิน ลองพิมพ์เช่น \"ค่าห้อง 6000 ข้าววันละ 150 เน็ต 600\"");
        return;
      }
      setPiles((x) => buildPiles(data.items!, x, uid));
      setBaseMode("custom");
      if (incomeNum > 0) setCustom(String(incomeNum));
      setPlanMsg({ items: data.items, ai: data.source === "ai" });
    } catch {
      setPlanErr("เชื่อมต่อไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setPlanBusy(false);
    }
  }

  const add = () => {
    const t = name.trim();
    if (!t) return;
    const v = Math.max(0, parseFloat(newValue.replace(/,/g, "")) || 0);
    setPiles((x) => [...x, { id: uid(), name: t, mode: newMode, value: v }]);
    setName("");
    setNewValue("");
    setCreateOpen(false);
  };
  const upd = (id: string, patch: Partial<Pile>) => setPiles((x) => x.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const denom = Math.max(base, allocated, 1);

  const field = "h-11 rounded-xl";
  const hasPiles = rows.length > 0 || taxPile > 0;

  return (
    <div className="space-y-4">
      <section className="space-y-2 pt-1">
        <p className="text-xs font-semibold text-primary">จัดสรรงบประมาณ</p>
        <h1 className="text-3xl font-bold tracking-tight">วางแผนการเงิน</h1>
        <p className="text-sm text-muted-foreground">แบ่งเงินเป็นกองตามค่าใช้จ่าย เป็นแผนในแอปเท่านั้น ไม่ได้ย้ายเงินจริง</p>
      </section>

      <section className="rounded-2xl border bg-card shadow-sm">
        <button
          type="button"
          onClick={() => setEditBase((v) => !v)}
          aria-expanded={editBase}
          className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <Wallet className="h-5 w-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-muted-foreground">เงินก้อนที่จะแบ่ง</span>
            <span className="block text-xl font-bold tabular-nums text-primary" data-testid="pile-base">฿ {num(base)}</span>
          </span>
          <span className="flex shrink-0 flex-col items-center gap-0.5 text-[10px] leading-tight text-muted-foreground">
            <Pointer className={cn("h-4 w-4 transition-transform", editBase && "rotate-180")} aria-hidden />
            {editBase ? "แตะเพื่อปิด" : "แตะเพื่อแก้ไข"}
          </span>
        </button>
        {editBase && (
          <div className="space-y-3 border-t px-3 pb-3 pt-3">
            <label className="block text-sm font-semibold">
              แหล่งเงิน
              <Select value={baseMode} onChange={(e) => setBaseMode(e.target.value as typeof baseMode)} aria-label="ฐานเงินที่จะแบ่ง" className={cn(field, "mt-1.5 font-normal")}>
                <option value="usable">เงินที่ใช้ได้จริงเดือนนี้ (หลังหักรายจ่ายและกันภาษีแล้ว)</option>
                <option value="cashIn">เงินเข้าเดือนนี้ (กันภาษีเป็นกองแรกให้อัตโนมัติ)</option>
                <option value="custom">กรอกจำนวนเอง</option>
              </Select>
            </label>
            {baseMode === "custom" && (
              <label className="block text-sm font-semibold">
                จำนวนเงิน (บาท)
                <Input inputMode="decimal" className={cn(field, "mt-1.5 font-normal")} placeholder="เช่น 30000" aria-label="จำนวนเงินที่จะแบ่ง" value={custom} onChange={(e) => setCustom(e.target.value)} />
              </label>
            )}
          </div>
        )}
      </section>

      <section className="rounded-2xl border bg-card p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <IconTile icon={Sparkles} />
          <div>
            <h2 className="text-base font-semibold leading-tight">สร้างกองด้วย AI</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">ระบุค่าใช้จ่ายรายวัน รายสัปดาห์ หรือรายเดือน ระบบจะแปลงเป็นยอดต่อเดือน</p>
          </div>
        </div>
        <div className="mt-4 space-y-3">
          <label className="block text-sm font-semibold">
            รายได้ต่อเดือน (บาท)
            <Input inputMode="decimal" className={cn(field, "mt-1.5 font-normal")} placeholder="เช่น 25000" aria-label="รายได้ต่อเดือน" data-testid="plan-income" value={income} onChange={(e) => setIncome(e.target.value)} />
          </label>
          <label className="block text-sm font-semibold">
            ค่าใช้จ่ายของคุณ
            <textarea
              value={plan}
              onChange={(e) => setPlan(e.target.value)}
              maxLength={600}
              rows={4}
              data-testid="plan-text"
              aria-label="ค่าใช้จ่ายของคุณ"
              placeholder={"เช่น ค่าห้อง 6000 ข้าววันละ 150 ค่ารถวันละ 60 เน็ต 600 ผ่อนมือถือ 1200 กาแฟวันละ 80"}
              className="mt-1.5 w-full rounded-xl border bg-card px-3 py-2.5 text-sm font-normal placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
          <Button type="button" className="h-12 w-full rounded-xl text-base" onClick={makePlan} disabled={planBusy || !plan.trim()} data-testid="plan-submit">
            <Sparkles className="h-4 w-4" aria-hidden /> {planBusy ? <><BouncingDots className="text-primary-foreground" label="กำลังสร้างกองเงิน" /> กำลังสร้าง</> : "สร้างกองเงิน"}
          </Button>
          {planErr && <p className="text-xs text-destructive">{planErr}</p>}
          {planMsg && (
            <div className="space-y-1 rounded-xl bg-muted/60 p-3 text-xs" data-testid="plan-result">
              <p className="font-semibold">สร้างกองเงินแล้ว {planMsg.items.length} รายการ{planMsg.ai ? " (AI แยกรายการ)" : ""}</p>
              <p>ค่าใช้จ่ายรวม {num(totalMonthly(planMsg.items))} บาท/เดือน (รายวันคิด {30} วัน)</p>
              {incomeNum > 0 ? (
                totalMonthly(planMsg.items) <= incomeNum ? (
                  <p>เหลือจากรายได้ {num(incomeNum - totalMonthly(planMsg.items))} บาท ยังไม่ได้หักภาษี ดูเงินที่ควรกันได้ที่หน้าแรก</p>
                ) : (
                  <p className="font-semibold text-destructive">ค่าใช้จ่ายมากกว่ารายได้ {num(totalMonthly(planMsg.items) - incomeNum)} บาท ลองลดบางหมวด</p>
                )
              ) : (
                <p>ใส่รายได้ต่อเดือนด้านบนเพื่อดูว่าเหลือเท่าไหร่</p>
              )}
              <p className="text-muted-foreground">กองชื่อเดียวกับที่มีอยู่จะถูกอัปเดตยอดใหม่ ตรวจและแก้ได้ที่รายการกองด้านล่าง</p>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl border bg-card shadow-sm">
        <button
          type="button"
          onClick={() => setCreateOpen((v) => !v)}
          aria-expanded={createOpen}
          className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
        >
          <IconTile icon={Plus} />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold leading-tight">สร้างกองเอง</span>
            <span className="block text-xs text-muted-foreground">ตั้งชื่อและเลือกเป็นบาทหรือ %</span>
          </span>
          <span className="flex shrink-0 flex-col items-center gap-0.5 text-[10px] leading-tight text-muted-foreground">
            <Pointer className={cn("h-4 w-4 transition-transform", createOpen && "rotate-180")} aria-hidden />
            {createOpen ? "แตะเพื่อปิด" : "แตะเพื่อสร้าง"}
          </span>
        </button>
        {createOpen && (
          <div className="border-t px-3 pb-3">
        <div className="mt-3 space-y-3">
          <label className="block text-sm font-semibold">
            ชื่อกอง
            <Input className={cn(field, "mt-1.5 font-normal")} placeholder="เช่น เงินออม" aria-label="ชื่อกองใหม่" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
          </label>
          <div className="flex flex-wrap gap-2">
            {PRESETS.filter((p) => !piles.some((x) => x.name === p)).map((p) => (
              <button key={p} type="button" onClick={() => setName(p)} className="rounded-full border px-3 py-1 text-xs text-muted-foreground hover:bg-muted">
                {p}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-[1fr_7rem] gap-2">
            <label className="block text-sm font-semibold">
              จำนวน
              <Input inputMode="decimal" className={cn(field, "mt-1.5 font-normal")} placeholder="0" aria-label="จำนวนของกองใหม่" value={newValue} onChange={(e) => setNewValue(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
            </label>
            <label className="block text-sm font-semibold">
              หน่วย
              <Select className={cn(field, "mt-1.5 font-normal")} value={newMode} onChange={(e) => setNewMode(e.target.value as Pile["mode"])} aria-label="หน่วยของกองใหม่">
                <option value="amount">บาท</option>
                <option value="percent">%</option>
              </Select>
            </label>
          </div>
          <Button type="button" className="h-12 w-full rounded-xl text-base" onClick={add} disabled={!name.trim()} data-testid="pile-add">
            <Plus className="h-4 w-4" aria-hidden /> สร้างกอง
          </Button>
        </div>

          </div>
        )}
      </section>

      {hasPiles && (
        <section className="space-y-3" data-testid="pile-cards">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight">กองเงินของฉัน</h2>
            <p className="text-sm">
              <span className="text-muted-foreground">แบ่งแล้ว {num(allocated)} บาท · </span>
              <span className={cn("font-bold", over && "text-destructive")}>
                {over ? "เกิน " : "เหลือ "}
                <span data-testid="pile-left">{over ? "−" : ""}{num(Math.abs(left))}</span> บาท
              </span>
            </p>
            {over && <p className="text-xs text-destructive">ผลรวมทุกกองมากกว่าเงินก้อนที่เลือก ลองลดจำนวนหรือเปอร์เซ็นต์ของบางกอง</p>}
          </div>

          {taxPile > 0 && (
            <div className="overflow-hidden rounded-2xl border bg-card shadow-sm" data-testid="pile-card">
              <div className="relative flex h-24 items-center justify-center" style={{ backgroundColor: `${COLORS[0]}1f` }}>
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/90 text-primary shadow-sm">
                  <ShieldCheck className="h-7 w-7" aria-hidden />
                </span>
                <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold">กันอัตโนมัติ</span>
              </div>
              <div className="space-y-1 p-4">
                <h3 className="text-base font-bold">ภาษี</h3>
                <p className="text-xs text-muted-foreground">กันไว้ให้ก่อนจากเงินเข้าเดือนนี้</p>
                <p className="pt-1 text-2xl font-bold text-primary">{num(taxPile)} <span className="text-sm font-semibold">บาท</span></p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, (taxPile / denom) * 100)}%`, backgroundColor: COLORS[0] }} />
                </div>
              </div>
            </div>
          )}

          {rows.map((r) => {
            const Icon = pileIcon(r.name);
            return (
              <div key={r.id} className="overflow-hidden rounded-2xl border bg-card shadow-sm" data-testid="pile-card">
                <div className="relative flex h-24 items-center justify-center" style={{ backgroundColor: `${r.color}1f` }}>
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/90 shadow-sm" style={{ color: r.color }}>
                    <Icon className="h-7 w-7" aria-hidden />
                  </span>
                  <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold">
                    {r.mode === "percent" ? `${r.value || 0}%` : "จำนวนเงิน"}
                  </span>
                </div>
                <div className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="break-words text-base font-bold">{r.name}</h3>
                      {r.note && <p className="text-xs text-muted-foreground">{r.note}</p>}
                    </div>
                    <Button type="button" variant="ghost" size="sm" className="-mr-2 -mt-1 shrink-0" aria-label={`ลบกอง ${r.name}`} onClick={() => setPiles((x) => x.filter((p) => p.id !== r.id))}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="text-2xl font-bold text-primary">{num(r.amount)} <span className="text-sm font-semibold">บาท</span></p>
                  <div className="flex gap-2">
                    <Input
                      inputMode="decimal"
                      className="h-11 rounded-xl"
                      aria-label={`จำนวนของกอง ${r.name}`}
                      value={String(r.value || "")}
                      placeholder="0"
                      onChange={(e) => upd(r.id, { value: Math.max(0, parseFloat(e.target.value.replace(/,/g, "")) || 0) })}
                    />
                    <Select className="h-11 w-28 shrink-0 rounded-xl" value={r.mode} onChange={(e) => upd(r.id, { mode: e.target.value as Pile["mode"] })} aria-label={`หน่วยของกอง ${r.name}`}>
                      <option value="percent">%</option>
                      <option value="amount">บาท</option>
                    </Select>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full" style={{ width: `${Math.min(100, (r.amount / denom) * 100)}%`, backgroundColor: r.color }} />
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      <section className="space-y-3 pt-2">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-primary">ภาพรวมรายจ่าย</p>
          <h2 className="text-2xl font-bold tracking-tight">ค่าใช้จ่ายของฉัน</h2>
          <p className="text-sm text-muted-foreground">แตะการ์ดเพื่อดูรายการย่อยในแต่ละหมวดหมู่ (ยอดของเดือนนี้)</p>
          <Link href="/transactions" className="inline-flex items-center gap-1 pt-1 text-sm font-semibold text-primary">
            ดูรายการทั้งหมด <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        {cats.map((c) => {
          const info = CAT[c.name] ?? { icon: Receipt, desc: "", tint: "bg-muted" };
          const Icon = info.icon;
          return (
            <Link
              key={c.name}
              href={`/transactions?category=${encodeURIComponent(c.name)}`}
              data-testid="cat-card"
              className="block overflow-hidden rounded-2xl border bg-card shadow-sm transition-shadow hover:shadow-md"
            >
              <div className={cn("relative flex h-28 items-center justify-center", info.tint)}>
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/90 text-primary shadow-sm">
                  <Icon className="h-8 w-8" aria-hidden />
                </span>
                <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold">{c.count} รายการ</span>
              </div>
              <div className="space-y-1 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold">{c.name}</h3>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground" aria-hidden />
                </div>
                <p className="text-xs text-muted-foreground">{info.desc}</p>
                <p className="pt-1 text-2xl font-bold text-primary">
                  {num(c.amount)} <span className="text-sm font-semibold">บาท</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {c.amount > 0 ? `คิดเป็น ${Math.round(c.share)}% ของรายจ่ายเดือนนี้` : "ยังไม่มีรายจ่ายในหมวดนี้เดือนนี้"}
                </p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, c.share)}%` }} />
                </div>
              </div>
            </Link>
          );
        })}
      </section>

      <p className="px-2 pb-2 text-center text-xs text-muted-foreground">เป็นแค่ตัวช่วยวางแผน ยอดในแอปไม่ได้เชื่อมกับบัญชีธนาคาร ต้องโอนแยกเองถ้าต้องการแยกเงินจริง</p>
    </div>
  );
}