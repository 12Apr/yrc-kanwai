"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ChevronDown, Download, Plus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useData } from "@/lib/data-context";
import { calculateTax, type TaxInput } from "@/lib/tax/calculateTax";
import { getRules, type ExtraKind, type RentKind } from "@/lib/tax/config";
import { primaryType, ytdTotals } from "@/lib/tax/estimate";
import { buildSnapshot, filingGaps, type FilingSnapshot } from "@/lib/filing-snapshot";
import type { Filing, IncomeType } from "@/lib/types";
import { baht, num } from "@/lib/utils";

type JobType = "salary" | "freelance" | "royalty" | "interest" | "rent" | "profMed" | "profOther" | "contract" | "selling";
const JOBS: { t: JobType; label: string }[] = [
  { t: "salary", label: "พนักงานประจำ (เงินเดือน)" },
  { t: "freelance", label: "ฟรีแลนซ์ / รับจ้างอิสระ" },
  { t: "royalty", label: "ค่าลิขสิทธิ์ / สิทธิ 40(3)" },
  { t: "interest", label: "ดอกเบี้ย / ปันผล" },
  { t: "rent", label: "ให้เช่าทรัพย์สิน" },
  { t: "profMed", label: "วิชาชีพอิสระ: แพทย์ / ประกอบโรคศิลปะ" },
  { t: "profOther", label: "วิชาชีพอิสระ: กฎหมาย วิศวกร สถาปนิก บัญชี ประณีตศิลป์" },
  { t: "contract", label: "รับเหมาก่อสร้าง (ผู้รับเหมาจัดหาวัสดุเอง)" },
  { t: "selling", label: "ขายของ / ธุรกิจ" },
];
const JOB_TYPES: JobType[] = JOBS.map((j) => j.t);
const n = (s: string | undefined) => Math.max(0, parseFloat((s || "0").replace(/,/g, "")) || 0);

export type AfterCtx = { snapshot: FilingSnapshot | null; gaps: string[]; defaultName: string };

export function FilingPlanner({ after }: { after?: (c: AfterCtx) => ReactNode }) {
  const { profile, txs, saveProfile } = useData();
  const rules = getRules(profile.taxYear);
  const filing: Filing = profile.filing ?? { form: null, v: {}, rows: [] };
  const { form, v, rows } = filing;
  const [pick, setPick] = useState<ExtraKind | "">("");
  const [job, setJob] = useState<JobType | "">("");
  const [dedOpen, setDedOpen] = useState(false);

  const save = (p: Partial<Filing>) => saveProfile({ ...profile, filing: { ...filing, ...p } });
  const setV = (k: string, val: string) => save({ v: { ...v, [k]: val } });

  const only91 = form === "91";
  const fromProfile = (profile.sources.filter((s) => (JOB_TYPES as string[]).includes(s)) as JobType[]);
  const active: JobType[] = only91 ? ["salary"] : filing.incomes ?? (fromProfile.length ? fromProfile : ["freelance"]);
  const has = (t: JobType) => active.includes(t);
  const otherIncome = n(v.freelance) + n(v.selling) + n(v.interest) + n(v.rent) + n(v.royalty) + n(v.profMed) + n(v.profOther) + n(v.contract);
  const suggested: "90" | "91" =
    profile.sources.length > 0 && profile.sources.every((s) => s === "salary") ? "91" : "90";

  function pull() {
    const y = ytdTotals(txs, new Date().getFullYear());
    y[primaryType(profile)] += profile.openingIncome ?? 0;
    const year = String(new Date().getFullYear());
    const salaryMonths = primaryType(profile) === "salary" && (profile.openingIncome ?? 0) > 0
      ? Math.max(1, new Date().getMonth() + 1)
      : Math.max(
      1,
      new Set(txs.filter((t) => t.kind === "income" && (t.incomeType ?? "unknown") === "salary" && t.date.startsWith(year)).map((t) => t.date.slice(0, 7))).size,
    );
    const found = JOB_TYPES.filter((t) => (t === "freelance" ? y.freelance + y.unknown : t in y ? (y as Record<string, number>)[t] : 0) > 0);
    save({
      incomes: found.length ? found : filing.incomes,
      v: {
        ...v,
        salaryMonthly: String(Math.round(y.salary / salaryMonths)),
        salaryChanges: "[]",
        salaryBonus: "",
        freelance: v.freelance ?? "",
        selling: String(Math.round(y.selling)),
        interest: String(Math.round(y.interest)),
        rent: String(Math.round(y.rent)),
        actualCost: String(Math.round(y.actualCost)),
        withheld: String(Math.round(y.withheld)),
        childMode: profile.children === 0 ? "0" : profile.children === 1 ? "1" : "many",
        childTotal: String(profile.children),
        childNew: "0",
        parentMode: profile.parents > 0 ? "1" : "0",
        pFather: profile.parents >= 1 ? "1" : "",
        pMother: profile.parents >= 2 ? "1" : "",
        pSpFather: profile.parents >= 3 ? "1" : "",
        pSpMother: profile.parents >= 4 ? "1" : "",
        disabledCare: String(profile.disabledCare),
        socialSecurity: String(profile.socialSecurity),
        lifeInsurance: String(profile.lifeInsurance),
        marital: profile.marital === "married" ? "married" : profile.marital === "divorced" ? "divorced" : "single",
        spouse: profile.marital === "married" && profile.spouseNoIncome ? "1" : "",
      },
      rows: profile.otherDeductions > 0 ? [{ id: Date.now(), kind: "custom", amount: String(profile.otherDeductions) }] : rows,
    });
  }

  const childMode = v.childMode ?? "0";
  const kidsTotal = childMode === "1" ? 1 : childMode === "many" ? Math.floor(n(v.childTotal)) : 0;
  const kidsNew = childMode === "many" ? Math.max(0, Math.min(Math.floor(n(v.childNew)), kidsTotal - 1)) : 0;
  const kidsFull = kidsTotal - kidsNew;

  const rentKind = (v.rentKind as RentKind) || "building";
  type SalChange = { id: number; month: number; amount: string };
  const salChanges: SalChange[] = (() => {
    try { const x = JSON.parse(v.salaryChanges || "[]"); return Array.isArray(x) ? x : []; } catch { return []; }
  })();
  const setChanges = (list: SalChange[]) => setV("salaryChanges", JSON.stringify(list));
  const monthlyFor = (m: number) => {
    let cur = n(v.salaryMonthly);
    for (const c of [...salChanges].sort((x, y) => x.month - y.month)) if (c.month <= m) cur = n(c.amount);
    return cur;
  };
  const salaryYear = Array.from({ length: 12 }, (_, i) => monthlyFor(i + 1)).reduce((x, y) => x + y, 0) + n(v.salaryBonus);
  const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  const parentOn = v.parentMode === "1";
  const parentKeys = ["pFather", "pMother", "pSpFather", "pSpMother"] as const;
  const parentsCount = parentOn ? parentKeys.filter((k) => v[k] === "1").length : 0;
  const marital = v.marital ?? (profile.marital === "married" ? "married" : profile.marital === "divorced" ? "divorced" : "single");
  const hasSpouse = marital === "married" || marital === "marriedMid";
  const married = hasSpouse;
  const spouseClaim = hasSpouse && v.spouse === "1";

  const input = (mode: "flat" | "actual"): TaxInput => ({
    salary: has("salary") ? salaryYear : 0,
    freelance: has("freelance") ? n(v.freelance) : 0,
    selling: has("selling") ? n(v.selling) : 0,
    interest: has("interest") ? n(v.interest) : 0,
    rent: has("rent") ? n(v.rent) : 0,
    royalty: has("royalty") ? n(v.royalty) : 0,
    profMed: has("profMed") ? n(v.profMed) : 0,
    profOther: has("profOther") ? n(v.profOther) : 0,
    contract: has("contract") ? n(v.contract) : 0,
    sellingMode: mode,
    sellingActualExpense: n(v.actualCost),
    withheld: n(v.withheld),
    deductions: {
      married: spouseClaim, spouseNoIncome: spouseClaim,
      children: kidsFull, childrenNew: kidsNew, parents: parentsCount, disabledCare: n(v.disabledCare),
      socialSecurity: n(v.socialSecurity), lifeInsurance: n(v.lifeInsurance), other: 0,
      extras: rows.map((r) => ({ kind: r.kind, amount: n(r.amount) })),
    },
  });

  const flat = useMemo(() => calculateTax(input("flat"), profile.taxYear), [filing, profile.taxYear]); // eslint-disable-line react-hooks/exhaustive-deps
  const actual = useMemo(() => calculateTax(input("actual"), profile.taxYear), [filing, profile.taxYear]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasSelling = has("selling") && n(v.selling) > 0;
  const better = hasSelling && actual.tax < flat.tax ? "actual" : "flat";
  const r = better === "actual" ? actual : flat;

  const refund = Math.max(0, r.withheld - r.tax);
  const inp = input(better === "actual" ? "actual" : "flat");
  const expLines: { label: string; amount: number; note: string }[] = [];
  const wageGross = inp.salary + inp.freelance;
  if (wageGross > 0) expLines.push({ label: "40(1)+(2) เงินเดือน/งานอิสระ", amount: Math.min(wageGross * rules.wageExpense.rate, rules.wageExpense.cap), note: "เหมา 50% ไม่เกิน 100,000" });
  if ((inp.royalty ?? 0) > 0) expLines.push({ label: "40(3) ลิขสิทธิ์", amount: Math.min((inp.royalty ?? 0) * rules.royaltyExpense.rate, rules.royaltyExpense.cap), note: "เหมา 50% ไม่เกิน 100,000" });
  if (inp.rent > 0) expLines.push({ label: "40(5) ค่าเช่า", amount: inp.rent * rules.rentRates[rentKind].rate, note: `เหมา ${Math.round(rules.rentRates[rentKind].rate * 100)}% (${rules.rentRates[rentKind].label})` });
  if ((inp.profMed ?? 0) > 0) expLines.push({ label: "40(6) แพทย์/โรคศิลปะ", amount: (inp.profMed ?? 0) * rules.profMedRate, note: "เหมา 60%" });
  if ((inp.profOther ?? 0) > 0) expLines.push({ label: "40(6) วิชาชีพอิสระอื่น", amount: (inp.profOther ?? 0) * rules.profOtherRate, note: "เหมา 30%" });
  if ((inp.contract ?? 0) > 0) expLines.push({ label: "40(7) รับเหมาก่อสร้าง", amount: (inp.contract ?? 0) * rules.contractRate, note: "เหมา 60%" });
  if (inp.selling > 0) expLines.push({ label: "40(8) ขายของ/ธุรกิจ", amount: inp.sellingMode === "actual" ? Math.min(inp.sellingActualExpense ?? 0, inp.selling) : inp.selling * rules.sellingFlatRate, note: inp.sellingMode === "actual" ? "หักตามจริงประหยัดกว่า" : n(v.actualCost) > 0 ? `ใช้เหมา ${Math.round(rules.sellingFlatRate * 100)}% เพราะหักได้มากกว่าต้นทุนจริง ${num(n(v.actualCost))}` : `เหมา ${Math.round(rules.sellingFlatRate * 100)}% (บางกิจการเหมาได้ 40%)` });
  const ytd = ytdTotals(txs, new Date().getFullYear());
  const unknownTx = txs.filter((t) => t.kind !== "expense" && (t.incomeType ?? "unknown") === "unknown" && t.date.startsWith(String(new Date().getFullYear())));
  const snapshot = buildSnapshot({
    taxYear: profile.taxYear,
    form: (form ?? "90") as "90" | "91",
    input: inp,
    result: r,
    rulesVerified: rules.verified,
    recorded: { salary: ytd.salary, freelance: ytd.freelance, selling: ytd.selling, interest: ytd.interest, rent: ytd.rent, unknownTotal: ytd.unknown, unknownCount: unknownTx.length },
  });
  const gaps = filingGaps({
    form: (form ?? "90") as "90" | "91",
    jobs: active,
    income: { salary: inp.salary, freelance: inp.freelance, selling: inp.selling, interest: inp.interest, rent: inp.rent, royalty: inp.royalty ?? 0, profMed: inp.profMed ?? 0, profOther: inp.profOther ?? 0, contract: inp.contract ?? 0 },
    salaryFilled: n(v.salaryMonthly) > 0 || n(v.salaryBonus) > 0,
  });
  const topLine = [...r.breakdown].reverse().find((b) => b.taxed > 0);
  const marginal = topLine?.rate ?? 0;
  const bucketGap = Math.max(0, r.payable - profile.taxBucket);

  if (!form) {
    return (
      <div className="space-y-4">
      <Card className="rounded-2xl border-primary/30" data-tour="form-pick">
        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-base">เลือกแบบที่จะยื่น</CardTitle>
          <CardDescription>เลือกแล้วแอปจะแสดงเฉพาะช่องที่ต้องกรอกในแบบนั้น และคำนวณภาษีให้</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 p-4 pt-0">
          {(["91", "90"] as const).map((f) => (
            <button key={f} type="button" onClick={() => save({ form: f })} className="rounded-xl border p-3 text-left hover:bg-secondary">
              <p className="text-sm font-semibold">
                ภ.ง.ด. {f} {suggested === f && <Badge variant="warm" className="ml-1">แนะนำตามข้อมูลของคุณ</Badge>}
              </p>
              <p className="text-xs text-muted-foreground">
                {f === "91" ? "มีเงินได้จากเงินเดือน/บำนาญ (ม.40(1)) อย่างเดียว" : "มีเงินได้อื่นด้วย เช่น งานอิสระ ขายของ ดอกเบี้ย ค่าเช่า (หรือมีเงินเดือนร่วมกับรายได้อื่น)"}
              </p>
            </button>
          ))}
        </CardContent>
      </Card>
      {after?.({ snapshot: null, gaps: ["ยังไม่ได้เลือกแบบที่จะยื่น"], defaultName: "" })}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="rounded-2xl border-primary/30">
        <CardHeader className="space-y-3 p-4 pb-3">
          <div>
            <CardTitle className="text-base">วางแผนยื่นแบบ ภ.ง.ด. {form}</CardTitle>
            <CardDescription>ปีภาษี {profile.taxYear} · กรอกตัวเลขทั้งปี แอปคำนวณให้ทันที</CardDescription>
          </div>
          <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-2" data-tour="plan-switch">
            {(["91", "90"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => save({ form: f })}
                className={`h-10 rounded-xl border text-sm font-semibold transition ${form === f ? "border-primary bg-primary text-primary-foreground shadow-sm" : "bg-card text-muted-foreground hover:bg-secondary"}`}
              >
                ภ.ง.ด. {f}
              </button>
            ))}
            <Button variant="outline" size="sm" className="h-10 rounded-xl" onClick={pull}><Download className="h-4 w-4" /> ดึงที่จด</Button>
          </div>
          {only91 && otherIncome > 0 && (
            <p className="rounded-md bg-warm-soft p-2 text-xs text-warm">
              มีเงินได้อื่นที่ไม่ใช่เงินเดือน {baht(otherIncome)} ซึ่งแบบ 91 ไม่รองรับ (ยังไม่นับในผลด้านล่าง) ต้องใช้ ภ.ง.ด. 90{" "}
              <button type="button" className="font-bold underline" onClick={() => save({ form: "90" })}>เปลี่ยนเป็นแบบ 90</button>
            </p>
          )}
          <p className="text-[11px] text-muted-foreground">"ดึงจากที่จดไว้" ใช้ยอดที่จดถึงตอนนี้ ถ้ายังไม่ครบปีให้แก้เป็นยอดทั้งปีที่คาด</p>
        </CardHeader>
        <CardContent className="space-y-3 p-4 pt-0" data-tour="plan-income">
          <div>
            <p className="mb-2 text-xs font-semibold text-muted-foreground">{only91 ? "เงินได้ทั้งปี (บาท)" : "คุณทำอาชีพ/มีรายได้จากอะไร"}</p>
            {!only91 && (
              <div className="mb-3 space-y-2">
                <div className="flex gap-2">
                  <Select value={job} onChange={(e) => setJob(e.target.value as JobType | "")} aria-label="อาชีพหรือประเภทรายได้">
                    <option value="">เลือกอาชีพ/ประเภทรายได้...</option>
                    {JOBS.filter((j) => !has(j.t)).map((j) => (
                      <option key={j.t} value={j.t}>{j.label}</option>
                    ))}
                  </Select>
                  <Button type="button" size="sm" className="h-10 shrink-0" disabled={!job}
                    onClick={() => { if (job) { save({ incomes: [...active, job] }); setJob(""); } }}>
                    <Plus className="h-4 w-4" /> เพิ่ม
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {active.map((t) => (
                    <span key={t} className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs font-semibold">
                      {JOBS.find((j) => j.t === t)?.label}
                      {active.length > 1 && (
                        <button type="button" aria-label="เอาออก" onClick={() => save({ incomes: active.filter((x) => x !== t) })}><X className="h-3 w-3" /></button>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {has("salary") && (
                <div className="space-y-3 sm:col-span-2">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label="เงินเดือนต่อเดือน 40(1) (บาท)" k="salaryMonthly" v={v} on={setV} />
                    <Field label="โบนัส / รายได้พิเศษทั้งปี (ถ้ามี)" k="salaryBonus" v={v} on={setV} />
                  </div>
                  {salChanges.map((c) => (
                    <div key={c.id} className="flex items-end gap-2">
                      <div className="w-28 shrink-0 space-y-1.5">
                        <Label className="text-xs">เริ่มเดือน</Label>
                        <Select value={String(c.month)} aria-label="เดือนที่เงินเดือนเปลี่ยน" onChange={(e) => setChanges(salChanges.map((x) => (x.id === c.id ? { ...x, month: Number(e.target.value) } : x)))}>
                          {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                        </Select>
                      </div>
                      <div className="flex-1 space-y-1.5">
                        <Label className="text-xs">เงินเดือนใหม่ (บาท/เดือน)</Label>
                        <Input inputMode="decimal" placeholder="0" aria-label="เงินเดือนใหม่" value={c.amount} onChange={(e) => setChanges(salChanges.map((x) => (x.id === c.id ? { ...x, amount: e.target.value } : x)))} />
                      </div>
                      <Button type="button" variant="ghost" size="sm" className="h-10" aria-label="ลบ" onClick={() => setChanges(salChanges.filter((x) => x.id !== c.id))}><X className="h-4 w-4" /></Button>
                    </div>
                  ))}
                  <button type="button" className="text-xs font-semibold text-primary underline" onClick={() => setChanges([...salChanges, { id: Date.now(), month: 7, amount: "" }])}>
                    + ปรับเงินเดือน / เปลี่ยนงานระหว่างปี
                  </button>
                  {salaryYear > 0 && <p className="text-xs text-muted-foreground">รวมเงินเดือนทั้งปี {num(Math.round(salaryYear))} บาท</p>}
                </div>
              )}
              {has("freelance") && <Field label="ค่าจ้างงานอิสระ 40(2)" k="freelance" v={v} on={setV} />}
              {has("royalty") && <Field label="ค่าลิขสิทธิ์/สิทธิ 40(3) (เหมา 50% ไม่เกิน 100,000)" k="royalty" v={v} on={setV} />}
              {has("profMed") && <Field label="วิชาชีพอิสระ แพทย์/โรคศิลปะ 40(6) (เหมา 60%)" k="profMed" v={v} on={setV} />}
              {has("profOther") && <Field label="วิชาชีพอิสระอื่น 40(6) (เหมา 30%)" k="profOther" v={v} on={setV} />}
              {has("contract") && <Field label="รับเหมาก่อสร้าง 40(7) (เหมา 60%)" k="contract" v={v} on={setV} />}
              {has("selling") && (
                <>
                  <Field label="ขายของ/ธุรกิจ 40(8)" k="selling" v={v} on={setV} />
                  <Field label="ต้นทุนจริงของขายของ 40(8) (เว้นว่าง = เหมา)" k="actualCost" v={v} on={setV} hint="แอปเทียบเหมากับตามจริงให้ แล้วใช้แบบที่ภาษีน้อยกว่า ถ้าต้นทุนจริงน้อยกว่าเหมา จะใช้เหมา (ไม่ต้องมีใบเสร็จ)" />
                </>
              )}
              {has("interest") && <Field label="ดอกเบี้ย/ปันผล 40(4)" k="interest" v={v} on={setV} hint="ใส่ยอดก่อนหักภาษี รวมทั้งปี (ขอหนังสือรับรองจากธนาคาร/โบรกเกอร์) กำไรขายหุ้นไทยในตลาดไม่ต้องใส่ หุ้นนอกตลาดใส่เฉพาะส่วนกำไร ตรวจ rd.go.th ก่อนยื่น" />}
              {has("rent") && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs">ค่าเช่าจากทรัพย์สินประเภทไหน</Label>
                    <Select value={rentKind} onChange={(e) => setV("rentKind", e.target.value)} aria-label="ชนิดทรัพย์สินที่ให้เช่า">
                      {(Object.keys(rules.rentRates) as RentKind[]).map((k) => (
                        <option key={k} value={k}>{rules.rentRates[k].label} (เหมา {Math.round(rules.rentRates[k].rate * 100)}%)</option>
                      ))}
                    </Select>
                  </div>
                  <Field label="ค่าเช่า 40(5)" k="rent" v={v} on={setV} />
                </>
              )}
              {(has("rent") || has("selling") || has("contract") || has("profMed") || has("profOther")) && (
                <Field label="ภาษีครึ่งปี ภ.ง.ด.94 ที่ชำระไว้แล้ว (ถ้ามี)" k="paid" v={v} on={setV} hint="เงินได้ 40(5)–(8) ที่ยื่นครึ่งปีไปแล้ว ภาษีที่จ่ายไปนับเป็นเครดิตหักออกจากภาษีทั้งปีได้" />
              )}
              <Field label="ภาษีที่ถูกหัก ณ ที่จ่าย (รวมจากใบ 50 ทวิ)" k="withheld" v={v} on={setV} hint="บวกยอดภาษีที่หักและนำส่งไว้ของทุกใบ พนักงานประจำมักมี 1 ใบต่อปี ฟรีแลนซ์ได้ 1 ใบต่อการจ่ายที่ถูกหัก ไม่มีใบใส่ 0" />
            </div>
            {expLines.length > 0 && (
              <div className="mt-3 rounded-md bg-secondary p-3 text-xs">
                <p className="mb-1 font-semibold text-primary">หักค่าใช้จ่ายได้ (คำนวณให้ทันที)</p>
                {expLines.map((e) => (
                  <p key={e.label} className="flex justify-between gap-2">
                    <span>{e.label} <span className="text-muted-foreground">· {e.note}</span></span>
                    <span className="shrink-0 font-semibold">{num(Math.round(e.amount))} บาท</span>
                  </p>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl" data-tour="plan-ded">
        <button
          type="button"
          onClick={() => setDedOpen((o) => !o)}
          aria-expanded={dedOpen}
          data-testid="deductions-toggle"
          className="flex w-full items-center gap-3 px-4 py-3 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold leading-tight">ค่าลดหย่อน</span>
            <span className="block text-xs text-muted-foreground">รวม {num(Math.round(r.deductionsTotal))} บาท · {dedOpen ? "แตะเพื่อปิด" : "แตะเพื่อกรอกเพิ่ม"}</span>
          </span>
          <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition ${dedOpen ? "rotate-180" : ""}`} aria-hidden />
        </button>
        {dedOpen && (
        <CardContent className="space-y-4 border-t p-4">
          <div className="flex items-center justify-between gap-3 rounded-md bg-secondary p-3">
            <div>
              <p className="text-sm font-semibold text-primary">ลดหย่อนส่วนตัว</p>
              <p className="text-xs text-muted-foreground">ทุกคนได้อัตโนมัติ ไม่ต้องกรอก และรวมในผลคำนวณแล้ว</p>
            </div>
            <p className="shrink-0 text-lg font-bold text-primary">{baht(rules.deductions.personal)}</p>
          </div>
          <div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs">สถานภาพ ณ สิ้นปีภาษี</Label>
                <Select value={marital} onChange={(e) => setV("marital", e.target.value)} aria-label="สถานภาพการสมรส">
                  <option value="single">โสด</option>
                  <option value="widowed">หม้าย</option>
                  <option value="married">สมรสและอยู่ร่วมกันตลอดปี</option>
                  <option value="marriedMid">สมรสระหว่างปี</option>
                  <option value="divorced">หย่าระหว่างปี</option>
                </Select>
                {hasSpouse ? (
                  <label className="flex items-center gap-2 pt-1 text-sm">
                    <input type="checkbox" className="h-4 w-4" checked={v.spouse === "1"} onChange={(e) => setV("spouse", e.target.checked ? "1" : "")} />
                    คู่สมรสไม่มีเงินได้ (ลดหย่อน {num(rules.deductions.spouse)} บาท)
                  </label>
                ) : marital === "divorced" ? (
                  <p className="text-xs text-warm">แอปไม่นับลดหย่อนคู่สมรสให้กรณีหย่าระหว่างปี ตรวจเงื่อนไขที่ rd.go.th ถ้าคิดว่ามีสิทธิ์ ให้ใส่ที่ "ลดหย่อนอื่น ๆ" ใน dropdown ด้านล่าง</p>
                ) : (
                  <p className="text-xs text-muted-foreground">ไม่มีลดหย่อนคู่สมรส</p>
                )}
                {hasSpouse && v.spouse !== "1" && (
                  <p className="text-xs text-muted-foreground">ถ้าคู่สมรสมีเงินได้ จะยื่นแยกหรือรวมคำนวณกับคู่สมรสก็ได้ ภาษีรวมของทั้งคู่อาจต่างกัน แอปคำนวณเฉพาะส่วนของคุณ ตรวจเงื่อนไขที่ rd.go.th</p>
                )}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label className="text-xs">บุตร</Label>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
                  {([["0", "ไม่มี"], ["1", "มี 1 คน"], ["many", "มากกว่า 1 คน"]] as const).map(([m, t]) => (
                    <button key={m} type="button" onClick={() => setV("childMode", m)}
                      className={`rounded-md px-2 py-2 text-xs font-semibold transition ${childMode === m ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-background"}`}>
                      {t}
                    </button>
                  ))}
                </div>
                {childMode === "many" && (
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="มีบุตรทั้งหมดกี่คน" k="childTotal" v={v} on={setV} hint="ถ้ามีคนเดียว ให้กดปุ่ม มี 1 คน ด้านบนแทน" />
                    <Field label="ในนี้เกิดปี 2561 ขึ้นไป (ไม่นับคนแรก) กี่คน" k="childNew" v={v} on={setV} hint="คนแรก 30,000 ส่วนคนที่ 2 เป็นต้นไปที่เกิดตั้งแต่ปี 2561 ได้คนละ 60,000 ที่เกิดก่อนนั้นได้ 30,000" />
                  </div>
                )}
                {childMode !== "0" && <p className="text-xs text-muted-foreground">ลดหย่อนบุตรรวม {num(kidsFull * rules.deductions.child + kidsNew * rules.deductions.childNew)} บาท</p>}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label className="text-xs">ลดหย่อนเลี้ยงดูพ่อแม่ (30,000 บาท/คน)</Label>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                  {([["0", "ไม่ใช้สิทธิ์"], ["1", "ใช้สิทธิ์"]] as const).map(([m, t]) => (
                    <button key={m} type="button" onClick={() => setV("parentMode", m)}
                      className={`rounded-md px-2 py-2 text-xs font-semibold transition ${(v.parentMode ?? "0") === m ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-background"}`}>
                      {t}
                    </button>
                  ))}
                </div>
                {parentOn ? (
                  <div className="space-y-2 rounded-md border p-3">
                    <p className="text-xs text-muted-foreground">ติ๊กคนที่คุณเป็นผู้ใช้สิทธิ์</p>
                    {([["pFather", "พ่อ"], ["pMother", "แม่"], ...(married ? [["pSpFather", "พ่อของคู่สมรส"], ["pSpMother", "แม่ของคู่สมรส"]] : [])] as [string, string][]).map(([k, t]) => (
                      <label key={k} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" className="h-4 w-4" checked={v[k] === "1"} onChange={(e) => setV(k, e.target.checked ? "1" : "")} />
                        {t}
                      </label>
                    ))}
                    <p className="text-xs text-muted-foreground">รวม {num(parentsCount * rules.deductions.parent)} บาท</p>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">เลือก "ไม่ใช้สิทธิ์" ถ้าพี่น้องคนอื่นใช้สิทธิ์แล้วหรือพ่อแม่ไม่เข้าเงื่อนไข</p>
                )}
                <details className="text-[11px] text-muted-foreground">
                  <summary className="cursor-pointer font-semibold text-primary">เงื่อนไขสิทธิ์</summary>
                  <p className="mt-1 leading-snug">พ่อหรือแม่ต้องอายุ 60 ปีขึ้นไป มีเงินได้ไม่เกิน 30,000 บาทต่อปี และพ่อแม่แต่ละคนใช้สิทธิ์ได้กับลูกเพียงคนเดียวในหมู่พี่น้องต่อปี (ตรวจเงื่อนไขล่าสุดที่ rd.go.th)</p>
                </details>
              </div>
              <Field label="ประกันสังคม (บาท)" k="socialSecurity" v={v} on={setV} />
              <Field label="ประกันชีวิต (บาท) · รวมกับประกันสุขภาพตนเองไม่เกิน 100,000" k="lifeInsurance" v={v} on={setV} />
              <Field label="ผู้พิการที่ดูแล (คน)" k="disabledCare" v={v} on={setV} />
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground">ลดหย่อนเพิ่มเติม (กองทุน ประกันสุขภาพ ดอกเบี้ยบ้าน บริจาค ฯลฯ)</p>
            <div className="flex gap-2">
              <Select value={pick} onChange={(e) => setPick(e.target.value as ExtraKind | "")} aria-label="ประเภทลดหย่อน">
                <option value="">เลือกประเภทลดหย่อน...</option>
                {(Object.keys(rules.extras) as ExtraKind[]).map((k) => (
                  <option key={k} value={k}>{rules.extras[k].label}</option>
                ))}
              </Select>
              <Button type="button" size="sm" className="h-10 shrink-0" disabled={!pick}
                onClick={() => { if (pick) { save({ rows: [...rows, { id: Date.now(), kind: pick, amount: "" }] }); setPick(""); } }}>
                <Plus className="h-4 w-4" /> เพิ่ม
              </Button>
            </div>
            {rows.map((row) => {
              const rule = rules.extras[row.kind];
              const line = r.extraLines.find((l) => l.kind === row.kind);
              const first = rows.find((x) => x.kind === row.kind)?.id === row.id;
              return (
                <div key={row.id} className="space-y-1 rounded-md border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{rule.label}</p>
                      <p className="text-xs text-muted-foreground">{rule.hint}</p>
                    </div>
                    <Button type="button" variant="ghost" size="sm" aria-label="ลบรายการ" onClick={() => save({ rows: rows.filter((x) => x.id !== row.id) })}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <Input inputMode="decimal" placeholder="จำนวนเงิน (บาท)" aria-label={rule.label} value={row.amount}
                    onChange={(e) => save({ rows: rows.map((x) => (x.id === row.id ? { ...x, amount: e.target.value } : x)) })} />
                  {first && line && line.entered > 0 && (
                    <p className={`text-xs ${line.limited ? "text-warm" : "text-muted-foreground"}`}>
                      ใช้สิทธิได้ {num(line.allowed)} บาท{line.limited ? ` (จากที่ใส่ ${num(line.entered)} ติดเพดาน)` : ""}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
        )}
      </Card>

      <Card className="rounded-2xl" data-tour="plan-result">
        <CardHeader className="space-y-1 p-4 pb-2">
          <CardTitle className="text-base">สรุปยอดเงินทั้งหมด</CardTitle>
          <CardDescription>{refund > 0 ? "คาดว่าจะได้คืนภาษี" : "คาดว่าต้องจ่ายเพิ่มตอนยื่น"}</CardDescription>
          <p className="text-3xl font-bold text-primary" data-testid="filing-result">{baht(refund > 0 ? refund : r.payable)}</p>
          {r.minimumTaxApplied && <Badge variant="warm" className="w-fit">คิดตามภาษีขั้นต่ำ 0.5% (ม.48(2))</Badge>}
        </CardHeader>
        <CardContent className="space-y-3 p-4 pt-0 text-sm">
          <dl className="divide-y rounded-xl border">
            <Row l="เงินได้พึงประเมินรวม" v={r.assessable} />
            <Row l="หักค่าใช้จ่าย" v={-r.expenseDeduction} />
            <Row l="หักค่าลดหย่อน" v={-r.deductionsTotal} />
            <Row l="เงินได้สุทธิ" v={r.netIncome} bold />
            <Row l="ภาษีที่ต้องเสียทั้งปี" v={r.tax} bold />
            <Row l="เครดิตภาษี (หัก ณ ที่จ่าย + ชำระไว้แล้ว)" v={-r.withheld} />
          </dl>

          {hasSelling && (
            <p className="rounded-md bg-secondary p-3 text-xs">
              ขายของ: หักเหมา ภาษี {num(flat.tax)} · ตามจริง ภาษี {num(actual.tax)} บาท →
              {better === "actual" ? " ตามจริงประหยัดกว่า (ต้องมีหลักฐานต้นทุน)" : " เหมาประหยัดกว่าหรือเท่ากัน"} (ผลข้างบนใช้แบบที่ประหยัดกว่า)
            </p>
          )}

          <div className="space-y-1 rounded-md bg-secondary p-3">
            <p className="font-semibold text-primary">วางแผนการเงิน</p>
            {r.payable > 0 ? (
              <p>เตรียมเงินไว้ {baht(r.payable)} ก่อนวันยื่น{profile.taxBucket > 0 ? (bucketGap > 0 ? ` · ถังสำรองมี ${baht(profile.taxBucket)} ยังขาด ${baht(bucketGap)}` : ` · ถังสำรอง ${baht(profile.taxBucket)} พอแล้ว`) : ""}</p>
            ) : refund > 0 ? (
              <p>ถูกหักไว้เกิน คาดได้คืน {baht(refund)} (ขอคืนผ่านการยื่นแบบ ผูกพร้อมเพย์ไว้ให้เรียบร้อย)</p>
            ) : (
              <p>คาดว่าไม่ต้องจ่ายเพิ่มและไม่มีเงินคืน</p>
            )}
            {marginal > 0 ? (
              <p className="text-xs text-muted-foreground">
                เงินได้ส่วนสุดท้ายอยู่ที่อัตรา {Math.round(marginal * 100)}% ลดหย่อนเพิ่มทุก 10,000 บาท ประหยัดภาษีได้ราว {num(Math.round(10000 * marginal))} บาท (ถ้าเข้าเพดานสิทธิ)
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">เงินได้สุทธิยังอยู่ในช่วงยกเว้น ลดหย่อนเพิ่มจึงไม่ลดภาษีอีก</p>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            ประมาณการเพื่อวางแผน ไม่ใช่คำปรึกษาภาษี {rules.verified ? "" : `· ${rules.note}`}
            {!rules.alternativeMinimumTax.enabled && " · ยังไม่รวมภาษีขั้นต่ำ 0.5% (รอตรวจกฎ)"}
          </p>
        </CardContent>
      </Card>

      {after?.({ snapshot, gaps, defaultName: `แบบ ภ.ง.ด.${form} ปี ${profile.taxYear}` })}
    </div>
  );
}

function Field({ label, k, v, on, hint }: { label: string; k: string; v: Record<string, string>; on: (k: string, val: string) => void; hint?: string }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Input inputMode="decimal" value={v[k] ?? ""} onChange={(e) => on(k, e.target.value)} placeholder="0" aria-label={label} />
      {hint && (
        <details className="text-[11px] text-muted-foreground">
          <summary className="cursor-pointer font-semibold text-primary">วิธีหาตัวเลข</summary>
          <p className="mt-1 leading-snug">{hint}</p>
        </details>
      )}
    </div>
  );
}

function Row({ l, v, bold }: { l: string; v: number; bold?: boolean }) {
  return (
    <div className={`flex justify-between px-3 py-2 ${bold ? "bg-muted/60 font-bold" : ""}`}>
      <dt>{l}</dt>
      <dd>{v < 0 ? "−" : ""}{num(Math.abs(v))}</dd>
    </div>
  );
}