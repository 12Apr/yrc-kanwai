"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { useData } from "@/lib/data-context";
import { estimateYear, monthSummary, todayStr } from "@/lib/tax/estimate";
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

  // บันทึกอัตโนมัติหลังหยุดพิมพ์ครึ่งวินาที
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      saveProfile({ ...profile, piles, pileBase: baseMode, pileCustomBase: parseFloat(custom) || 0 });
    }, 500);
    return () => clearTimeout(t);
  }, [piles, baseMode, custom]); // eslint-disable-line react-hooks/exhaustive-deps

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
        <h1 className="text-xl font-bold">กองเงิน</h1>
        <p className="text-sm text-muted-foreground">วางแผนว่าจะแบ่งเงินเป็นกองละเท่าไหร่ เป็นแค่แผนในแอป ไม่ได้ย้ายเงินจริง</p>
      </div>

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
          <div className="flex h-4 w-full overflow-hidden rounded-full bg-muted" aria-label="สัดส่วนกองเงิน">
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
            </div>
          ))}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">เป็นแค่ตัวช่วยวางแผน ยอดในแอปไม่ได้เชื่อมกับบัญชีธนาคาร ต้องโอนแยกเองถ้าต้องการแยกเงินจริง</p>
    </div>
  );
}