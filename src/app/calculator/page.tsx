"use client";

import { useMemo, useState } from "react";
import { Download, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useData } from "@/lib/data-context";
import { calculateTax, type TaxInput } from "@/lib/tax/calculateTax";
import { getRules, type ExtraKind } from "@/lib/tax/config";
import { primaryType, ytdTotals } from "@/lib/tax/estimate";
import { baht, num } from "@/lib/utils";

type F = {
  salary: string; freelance: string; selling: string; interest: string; rent: string;
  actualCost: string; withheld: string;
  married: boolean; spouseNoIncome: boolean;
  children: string; parents: string; disabledCare: string;
  socialSecurity: string; lifeInsurance: string;
};
type ExtraRow = { id: number; kind: ExtraKind; amount: string };
const blank: F = {
  salary: "", freelance: "", selling: "", interest: "", rent: "", actualCost: "", withheld: "",
  married: false, spouseNoIncome: false, children: "", parents: "", disabledCare: "",
  socialSecurity: "", lifeInsurance: "",
};
let rowId = 1;
const n = (s: string) => Math.max(0, parseFloat((s || "0").replace(/,/g, "")) || 0);

export default function CalculatorPage() {
  const { txs, profile } = useData();
  const [f, setF] = useState<F>(blank);
  const [rows, setRows] = useState<ExtraRow[]>([]);
  const [pick, setPick] = useState<ExtraKind | "">("");
  const set = (p: Partial<F>) => setF({ ...f, ...p });
  const rules = getRules(profile.taxYear);

  function addRow() {
    if (!pick) return;
    setRows((r) => [...r, { id: rowId++, kind: pick, amount: "" }]);
    setPick("");
  }

  function pull() {
    const y = ytdTotals(txs, new Date().getFullYear());
    // รวมรายได้ก่อนเริ่มจดที่ผู้ใช้ระบุไว้ (ถ้ามี) เข้าประเภทรายได้หลัก
    const pt = primaryType(profile);
    y[pt] += profile.openingIncome ?? 0;
    setF({
      salary: String(Math.round(y.salary)),
      freelance: String(Math.round(y.freelance + y.unknown)),
      selling: String(Math.round(y.selling)),
      interest: String(Math.round(y.interest)),
      rent: String(Math.round(y.rent)),
      actualCost: String(Math.round(y.actualCost)),
      withheld: String(Math.round(y.withheld)),
      married: profile.marital === "married",
      spouseNoIncome: profile.spouseNoIncome,
      children: String(profile.children),
      parents: String(profile.parents),
      disabledCare: String(profile.disabledCare),
      socialSecurity: String(profile.socialSecurity),
      lifeInsurance: String(profile.lifeInsurance),
    });
    setRows(profile.otherDeductions > 0 ? [{ id: rowId++, kind: "custom", amount: String(profile.otherDeductions) }] : []);
  }

  const input = (mode: "flat" | "actual"): TaxInput => ({
    salary: n(f.salary), freelance: n(f.freelance), selling: n(f.selling), interest: n(f.interest), rent: n(f.rent),
    sellingMode: mode, sellingActualExpense: n(f.actualCost), withheld: n(f.withheld),
    deductions: {
      married: f.married, spouseNoIncome: f.spouseNoIncome,
      children: n(f.children), parents: n(f.parents), disabledCare: n(f.disabledCare),
      socialSecurity: n(f.socialSecurity), lifeInsurance: n(f.lifeInsurance), other: 0,
      extras: rows.map((r) => ({ kind: r.kind, amount: n(r.amount) })),
    },
  });

  const flat = useMemo(() => calculateTax(input("flat"), profile.taxYear), [f, rows, profile.taxYear]); // eslint-disable-line react-hooks/exhaustive-deps
  const actual = useMemo(() => calculateTax(input("actual"), profile.taxYear), [f, rows, profile.taxYear]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasSelling = n(f.selling) > 0;
  const better = hasSelling && actual.tax < flat.tax ? "actual" : "flat";
  const main = better === "actual" ? actual : flat;
  const result = main;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">เครื่องคำนวณภาษี</h1>
          <p className="text-sm text-muted-foreground">ปีภาษี {profile.taxYear} · ลองใส่ตัวเลขสมมติ หรือดึงจากที่จดไว้</p>
        </div>
        <Button variant="secondary" size="sm" onClick={pull}>
          <Download className="h-4 w-4" /> ดึงจากที่จดไว้
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">เงินได้ทั้งปี (บาท)</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3">
          <Field label="เงินเดือน 40(1)" v={f.salary} on={(v) => set({ salary: v })} />
          <Field label="ค่าจ้างงานอิสระ 40(2)" v={f.freelance} on={(v) => set({ freelance: v })} />
          <Field label="ขายของ/ธุรกิจ 40(8)" v={f.selling} on={(v) => set({ selling: v })} />
          <Field label="ต้นทุนจริงของขายของ" v={f.actualCost} on={(v) => set({ actualCost: v })} />
          <Field label="ดอกเบี้ย/ปันผล 40(4)" v={f.interest} on={(v) => set({ interest: v })} />
          <Field label="ค่าเช่า 40(5)" v={f.rent} on={(v) => set({ rent: v })} />
          <Field label="ภาษีที่ถูกหัก ณ ที่จ่ายแล้ว" v={f.withheld} on={(v) => set({ withheld: v })} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">ค่าลดหย่อน</CardTitle>
          <CardDescription>ส่วนตัว {num(rules.deductions.personal)} บาท รวมให้อัตโนมัติ</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3">
          <label className="col-span-2 flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4" checked={f.married && f.spouseNoIncome} onChange={(e) => set({ married: e.target.checked, spouseNoIncome: e.target.checked })} />
            สมรสและคู่สมรสไม่มีรายได้
          </label>
          <Field label="บุตร (คน)" v={f.children} on={(v) => set({ children: v })} />
          <Field label="พ่อแม่ (คน)" v={f.parents} on={(v) => set({ parents: v })} />
          <Field label="ประกันสังคม" v={f.socialSecurity} on={(v) => set({ socialSecurity: v })} />
          <Field label="ประกันชีวิต" v={f.lifeInsurance} on={(v) => set({ lifeInsurance: v })} />
          <Field label="ผู้พิการที่ดูแล (คน)" v={f.disabledCare} on={(v) => set({ disabledCare: v })} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">ลดหย่อนเพิ่มเติม</CardTitle>
          <CardDescription>เลือกประเภท กด "เพิ่ม" แล้วใส่จำนวนเงินที่จ่ายจริง แอปจะจำกัดตามเพดานให้</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Select value={pick} onChange={(e) => setPick(e.target.value as ExtraKind | "")} aria-label="ประเภทลดหย่อน">
              <option value="">เลือกประเภทลดหย่อน...</option>
              {(Object.keys(rules.extras) as ExtraKind[]).map((k) => (
                <option key={k} value={k}>{rules.extras[k].label}</option>
              ))}
            </Select>
            <Button type="button" size="sm" className="h-10 shrink-0" onClick={addRow} disabled={!pick}>
              <Plus className="h-4 w-4" /> เพิ่ม
            </Button>
          </div>

          {rows.length === 0 && <p className="text-xs text-muted-foreground">ยังไม่มีรายการ เช่น กองทุน RMF ประกันสุขภาพ ดอกเบี้ยบ้าน เงินบริจาค</p>}

          {rows.map((r) => {
            const rule = rules.extras[r.kind];
            const line = result.extraLines.find((l) => l.kind === r.kind);
            const first = rows.find((x) => x.kind === r.kind)?.id === r.id;
            return (
              <div key={r.id} className="space-y-1 rounded-md border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{rule.label}</p>
                    <p className="text-xs text-muted-foreground">{rule.hint}</p>
                  </div>
                  <Button type="button" variant="ghost" size="sm" aria-label="ลบรายการ" onClick={() => setRows((x) => x.filter((y) => y.id !== r.id))}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <Input inputMode="decimal" placeholder="จำนวนเงิน (บาท)" aria-label={rule.label} value={r.amount} onChange={(e) => setRows((x) => x.map((y) => (y.id === r.id ? { ...y, amount: e.target.value } : y)))} />
                {first && line && line.entered > 0 && (
                  <p className={`text-xs ${line.limited ? "text-warm" : "text-muted-foreground"}`}>
                    ใช้สิทธิได้ {num(line.allowed)} บาท{line.limited ? ` (จากที่ใส่ ${num(line.entered)} ติดเพดาน)` : ""}
                  </p>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card className="border-primary/30">
        <CardHeader className="pb-2">
          <CardDescription>ภาษีที่ต้องจ่ายหลังหักภาษี ณ ที่จ่าย</CardDescription>
          <p className="text-4xl font-bold text-primary" data-testid="calc-payable">{baht(main.payable)}</p>
          {main.minimumTaxApplied && <Badge variant="warm" className="w-fit">คิดตามภาษีขั้นต่ำ 0.5%</Badge>}
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <dl className="divide-y rounded-md border">
            <R l="เงินได้พึงประเมินรวม" v={main.assessable} />
            <R l="หักค่าใช้จ่าย" v={-main.expenseDeduction} />
            <R l="หักค่าลดหย่อน" v={-main.deductionsTotal} />
            <R l="เงินได้สุทธิ" v={main.netIncome} bold />
            <R l="ภาษีคำนวณตามขั้นบันได" v={main.taxByBrackets} />
            <R l="ภาษีที่ต้องเสีย" v={main.tax} bold />
            <R l="หัก ณ ที่จ่ายแล้ว" v={-main.withheld} />
          </dl>

          {hasSelling && (
            <div className="rounded-md bg-secondary p-3">
              <p className="font-semibold text-primary">เหมา vs ตามจริง (รายได้ขายของ)</p>
              <p>เหมา: ภาษี {num(flat.tax)} บาท · ตามจริง: ภาษี {num(actual.tax)} บาท</p>
              <p className="text-xs text-muted-foreground">
                {better === "actual" ? "หักตามจริงประหยัดกว่า (ต้องมีหลักฐานต้นทุน)" : "หักแบบเหมาประหยัดกว่าหรือเท่ากัน"}
              </p>
            </div>
          )}

          {main.breakdown.length > 0 && (
            <details>
              <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">ดูรายละเอียดขั้นบันได</summary>
              <table className="mt-2 w-full text-xs">
                <thead><tr className="text-left text-muted-foreground"><th className="py-1">ช่วงเงินได้สุทธิ</th><th>อัตรา</th><th className="text-right">ภาษี</th></tr></thead>
                <tbody>
                  {main.breakdown.map((b, i) => (
                    <tr key={i} className="border-t">
                      <td className="py-1">{num(b.from)} – {b.to === Infinity ? "ขึ้นไป" : num(b.to)}</td>
                      <td>{Math.round(b.rate * 100)}%</td>
                      <td className="text-right">{num(b.tax)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
          <p className="text-xs text-muted-foreground">
            ประมาณการเพื่อวางแผน ไม่ใช่คำปรึกษาภาษี {rules.verified ? "" : `· ${rules.note}`}
            {!rules.alternativeMinimumTax.enabled && " · ยังไม่รวมภาษีขั้นต่ำ 0.5% (รอตรวจกฎ)"}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, v, on }: { label: string; v: string; on: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Input inputMode="decimal" value={v} onChange={(e) => on(e.target.value)} placeholder="0" aria-label={label} />
    </div>
  );
}

function R({ l, v, bold }: { l: string; v: number; bold?: boolean }) {
  return (
    <div className={`flex justify-between px-3 py-2 ${bold ? "bg-muted/60 font-bold" : ""}`}>
      <dt>{l}</dt>
      <dd>{v < 0 ? "−" : ""}{num(Math.abs(v))}</dd>
    </div>
  );
}