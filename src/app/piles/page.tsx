"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { useData } from "@/lib/data-context";
import { estimateYear, monthSummary, todayStr } from "@/lib/tax/estimate";
import { buildPiles, totalMonthly, type PlanItem } from "@/lib/plan";
import type { Pile } from "@/lib/types";
import { baht, num } from "@/lib/utils";

const COLORS = ["#0f766e", "#d97706", "#2563eb", "#9333ea", "#db2777", "#65a30d", "#0891b2", "#ea580c"];
const PRESETS = ["ค่าใช้จ่ายประจำ", "เงินฉุกเฉิน", "เก็บเงินออม", "ลงทุน", "เที่ยว/ของรางวัล", "ให้ครอบครัว"];

const uid = () => Math.random().toString(36).slice(2, 9);

export default function PilesPage() {
  const { txs, profile, saveProfile } = useData();
  const today = useMemo(() => new Date(), []);
  const month = todayStr(today).slice(0, 7);
  const est = useMemo(() => estimateYear(txs, profile, today), [txs, profile, today]);
  const m = useMemo(() => monthSummary(txs, est, month), [txs, est, month]);

  const [piles, setPiles] = useState<Pile[]>(profile.piles ?? []);
  const [baseMode, setBaseMode] = useState(profile.pileBase ?? "usable");
  const [custom, setCustom] = useState(String(profile.pileCustomBase || ""));
  const [name, setName] = useState("");
  const [income, setIncome] = useState(String(profile.monthlyIncomeEstimate || ""));
  const [plan, setPlan] = useState("");
  const [planBusy, setPlanBusy] = useState(false);
  const [planMsg, setPlanMsg] = useState<{ items: PlanItem[]; ai: boolean } | null>(null);
  const [planErr, setPlanErr] = useState("");

  // บันทึกอัตโนมัติหลังหยุดพิมพ์ครึ่งวินาที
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

  const add = (n: string) => {
    const t = n.trim();
    if (!t) return;
    setPiles((x) => [...x, { id: uid(), name: t, mode: "percent", value: 10 }]);
    setName("");
  };
  const upd = (id: string, patch: Partial<Pile>) => setPiles((x) => x.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const segs = [
    ...(taxPile > 0 ? [{ label: "ภาษี", amount: taxPile, color: COLORS[0] }] : []),
    ...rows.map((r) => ({ label: r.name, amount: r.amount, color: r.color })),
  ];
  const denom = Math.max(base, allocated, 1);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">วางแผนการเงิน</h1>
        <p className="text-sm text-muted-foreground">วางแผนว่าจะแบ่งเงินเป็นกองละเท่าไหร่ เป็นแค่แผนในแอป ไม่ได้ย้ายเงินจริง</p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-1.5 text-sm"><Sparkles className="h-4 w-4 text-orange-500" /> เล่าค่าใช้จ่ายให้ AI สร้างกองเงิน</CardTitle>
          <CardDescription>พิมพ์ว่ามีค่าใช้จ่ายอะไรบ้าง วันละเท่าไหร่ หรือเดือนละเท่าไหร่ แล้ว AI จะแยกเป็นกองตามหมวดให้</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <label className="block text-xs text-muted-foreground">
            รายได้ต่อเดือน (ดึงจากที่กรอกตอนเริ่มต้น แก้ได้)
            <Input inputMode="decimal" className="mt-1" placeholder="เช่น 25000" aria-label="รายได้ต่อเดือน" data-testid="plan-income" value={income} onChange={(e) => setIncome(e.target.value)} />
          </label>
          <textarea
            value={plan}
            onChange={(e) => setPlan(e.target.value)}
            maxLength={600}
            rows={4}
            data-testid="plan-text"
            aria-label="ค่าใช้จ่ายของคุณ"
            placeholder={"เช่น ค่าห้อง 6000 ข้าววันละ 150 ค่ารถวันละ 60 เน็ต 600 ผ่อนมือถือ 1200 กาแฟวันละ 80"}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <Button type="button" className="w-full" onClick={makePlan} disabled={planBusy || !plan.trim()} data-testid="plan-submit">
            <Sparkles className="h-4 w-4" /> {planBusy ? "กำลังสร้างกองเงิน…" : "สร้างกองเงิน"}
          </Button>
          {planErr && <p className="text-xs text-destructive">{planErr}</p>}
          {planMsg && (
            <div className="space-y-1 rounded-md bg-muted/60 p-3 text-xs" data-testid="plan-result">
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
              <p className="text-muted-foreground">กองชื่อเดียวกับที่มีอยู่จะถูกอัปเดตยอดใหม่ ตรวจและแก้ได้ที่ "กองของคุณ" ด้านล่าง</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">เงินก้อนที่จะแบ่ง</CardTitle>
          <CardDescription>เลือกว่าจะแบ่งจากเงินก้อนไหน</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Select value={baseMode} onChange={(e) => setBaseMode(e.target.value as typeof baseMode)} aria-label="ฐานเงินที่จะแบ่ง">
            <option value="usable">เงินที่ใช้ได้จริงเดือนนี้ (หลังหักรายจ่ายและกันภาษีแล้ว)</option>
            <option value="cashIn">เงินเข้าเดือนนี้ (กันภาษีเป็นกองแรกให้อัตโนมัติ)</option>
            <option value="custom">กรอกจำนวนเอง</option>
          </Select>
          {baseMode === "custom" && (
            <Input inputMode="decimal" placeholder="จำนวนเงิน (บาท)" aria-label="จำนวนเงินที่จะแบ่ง" value={custom} onChange={(e) => setCustom(e.target.value)} />
          )}
          <p className="text-3xl font-bold text-primary" data-testid="pile-base">{baht(base)}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">ภาพรวมการแบ่ง</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex h-4 w-full overflow-hidden rounded-full bg-muted" aria-label="สัดส่วนการวางแผนการเงิน">
            {segs.map((s, i) => (
              <div key={i} style={{ width: `${Math.min(100, (s.amount / denom) * 100)}%`, backgroundColor: s.color }} title={s.label} />
            ))}
          </div>
          <dl className="divide-y rounded-md border text-sm">
            {taxPile > 0 && (
              <div className="flex items-center justify-between px-3 py-2">
                <dt className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: COLORS[0] }} />ภาษี (กันอัตโนมัติ)</dt>
                <dd>{num(taxPile)}</dd>
              </div>
            )}
            {rows.map((r) => (
              <div key={r.id} className="flex items-center justify-between px-3 py-2">
                <dt className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: r.color }} />{r.name}</dt>
                <dd>{num(r.amount)}{r.mode === "percent" ? ` (${r.value}%)` : ""}</dd>
              </div>
            ))}
            <div className={`flex justify-between px-3 py-2 font-bold ${over ? "text-destructive" : "bg-muted/60"}`}>
              <dt>{over ? "แบ่งเกินเงินที่มี" : "ยังไม่ได้แบ่ง (เหลือ)"}</dt>
              <dd data-testid="pile-left">{over ? "−" : ""}{num(Math.abs(left))}</dd>
            </div>
          </dl>
          {over && <p className="text-xs text-destructive">ผลรวมทุกกองมากกว่าเงินก้อนที่เลือก ลองลดจำนวนหรือเปอร์เซ็นต์ของบางกอง</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">กองของคุณ</CardTitle>
          <CardDescription>ตั้งชื่อกอง แล้วเลือกว่าจะแบ่งเป็นจำนวนเงินหรือเปอร์เซ็นต์</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input placeholder="ชื่อกอง เช่น เงินออม" aria-label="ชื่อกองใหม่" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add(name)} />
            <Button type="button" size="sm" className="h-10 shrink-0" onClick={() => add(name)} disabled={!name.trim()}>
              <Plus className="h-4 w-4" /> เพิ่มกอง
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {PRESETS.filter((p) => !piles.some((x) => x.name === p)).map((p) => (
              <button key={p} type="button" onClick={() => add(p)} className="rounded-full border px-3 py-1 text-xs text-muted-foreground hover:bg-muted">
                + {p}
              </button>
            ))}
          </div>

          {rows.length === 0 && <p className="text-xs text-muted-foreground">ยังไม่มีกอง กดตัวเลือกด้านบนเพื่อเริ่มได้เลย</p>}

          {rows.map((r) => (
            <div key={r.id} className="space-y-2 rounded-md border p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-sm font-semibold"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: r.color }} />{r.name}</p>
                <Button type="button" variant="ghost" size="sm" aria-label={`ลบกอง ${r.name}`} onClick={() => setPiles((x) => x.filter((p) => p.id !== r.id))}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex gap-2">
                <Input
                  inputMode="decimal"
                  aria-label={`จำนวนของกอง ${r.name}`}
                  value={String(r.value || "")}
                  placeholder="0"
                  onChange={(e) => upd(r.id, { value: Math.max(0, parseFloat(e.target.value.replace(/,/g, "")) || 0) })}
                />
                <Select className="w-28 shrink-0" value={r.mode} onChange={(e) => upd(r.id, { mode: e.target.value as Pile["mode"] })} aria-label={`หน่วยของกอง ${r.name}`}>
                  <option value="percent">%</option>
                  <option value="amount">บาท</option>
                </Select>
              </div>
              <p className="text-xs text-muted-foreground">= {num(r.amount)} บาท</p>
              {r.note && <p className="text-[11px] text-muted-foreground">{r.note}</p>}
            </div>
          ))}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">เป็นแค่ตัวช่วยวางแผน ยอดในแอปไม่ได้เชื่อมกับบัญชีธนาคาร ต้องโอนแยกเองถ้าต้องการแยกเงินจริง</p>
    </div>
  );
}