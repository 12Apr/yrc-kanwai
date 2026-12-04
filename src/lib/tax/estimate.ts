import { calculateTax, type TaxResult } from "./calculateTax";
import { getRules } from "./config";
import { INCOME_TYPE_INFO, type Profile, type Tx } from "../types";

export type YearTotals = {
  salary: number;
  freelance: number;
  selling: number;
  interest: number;
  rent: number;
  unknown: number;
  actualCost: number;
  withheld: number;
};

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const todayStr = (d = new Date()) => ymd(d);

export function ytdTotals(txs: Tx[], year: number): YearTotals {
  const t: YearTotals = { salary: 0, freelance: 0, selling: 0, interest: 0, rent: 0, unknown: 0, actualCost: 0, withheld: 0 };
  for (const x of txs) {
    if (!x.date.startsWith(String(year))) continue;
    if (x.kind === "expense") {
      if (x.category === "ต้นทุนงาน") t.actualCost += x.amount;
      continue;
    }
    const type = x.incomeType ?? "unknown";
    t.withheld += x.withheld ?? 0;
    if (type === "salary") t.salary += x.amount;
    else if (type === "freelance") t.freelance += x.amount;
    else if (type === "selling") t.selling += x.amount;
    else if (type === "interest") t.interest += x.amount;
    else if (type === "rent") t.rent += x.amount;
    else if (type === "unknown") t.unknown += x.amount;
  }
  return t;
}

function dayOfYear(d: Date) {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - start.getTime()) / 86_400_000);
}

export type YearEstimate = {
  low: TaxResult;
  mid: TaxResult;
  high: TaxResult;
  /** อัตราภาษีเฉลี่ยตามค่าสูงของช่วง ใช้กันเงินรายเดือน (กันเผื่อ) */
  reserveRate: number;
  ytd: YearTotals;
  ytdTaxable: number;
  ytdWithheld: number;
  /** เป้าหมายเงินที่ควรกันสะสมถึงวันนี้ */
  bucketTarget: number;
  unknownCount: number;
};

export function estimateYear(txs: Tx[], profile: Profile, today = new Date()): YearEstimate {
  const year = today.getFullYear();
  const ytd = ytdTotals(txs, year);
  const total = new Date(year, 11, 31).getTime() - new Date(year, 0, 0).getTime();
  const fraction = Math.max(dayOfYear(today), 30) / Math.round(total / 86_400_000);
  const scale = 1 / fraction;

  const married = profile.marital === "married";
  const deductions = {
    married,
    spouseNoIncome: profile.spouseNoIncome,
    children: profile.children,
    parents: profile.parents,
    disabledCare: profile.disabledCare,
    socialSecurity: profile.socialSecurity,
    lifeInsurance: profile.lifeInsurance,
    other: profile.otherDeductions,
  };

  const calc = (mult: number, includeUnknown: boolean) =>
    calculateTax(
      {
        salary: ytd.salary * scale * mult,
        // เงินที่ยังไม่แน่ใจ: กันเผื่อโดยนับเป็นงานอิสระ (ค่าสูง/กลาง) ไม่นับในค่าต่ำ
        freelance: (ytd.freelance + (includeUnknown ? ytd.unknown : 0)) * scale * mult,
        selling: ytd.selling * scale * mult,
        interest: ytd.interest * scale * mult,
        rent: ytd.rent * scale * mult,
        sellingMode: profile.sellingExpenseMode,
        sellingActualExpense: ytd.actualCost * scale * mult,
        deductions,
        withheld: ytd.withheld * scale * mult,
      },
      profile.taxYear,
    );

  const low = calc(0.85, false);
  const mid = calc(1, true);
  const high = calc(1.15, true);

  const ytdTaxable = ytd.salary + ytd.freelance + ytd.selling + ytd.interest + ytd.rent + ytd.unknown;
  const reserveRate = high.assessable > 0 ? high.tax / high.assessable : 0;
  const bucketTarget = Math.max(0, Math.round(reserveRate * ytdTaxable - ytd.withheld));
  const unknownCount = txs.filter((x) => x.kind === "income" && (x.incomeType ?? "unknown") === "unknown").length;

  return { low, mid, high, reserveRate, ytd, ytdTaxable, ytdWithheld: ytd.withheld, bucketTarget, unknownCount };
}

export type MonthSummary = {
  cashIn: number;
  expense: number;
  taxableIn: number;
  reserve: number;
  usable: number;
  /** รายรับที่ไม่นับภาษี (จดไว้แต่ไม่คิดภาษี) */
  nonTaxableIn: number;
};

export function monthSummary(txs: Tx[], est: YearEstimate, month: string): MonthSummary {
  let cashIn = 0,
    expense = 0,
    taxableIn = 0,
    withheld = 0,
    nonTaxableIn = 0;
  for (const x of txs) {
    if (!x.date.startsWith(month)) continue;
    if (x.kind === "expense") {
      expense += x.amount;
      continue;
    }
    const w = x.withheld ?? 0;
    cashIn += x.amount - w;
    const info = INCOME_TYPE_INFO[x.incomeType ?? "unknown"];
    if (info.taxable === false) nonTaxableIn += x.amount;
    else {
      taxableIn += x.amount;
      withheld += w;
    }
  }
  const reserve = Math.max(0, Math.round(est.reserveRate * taxableIn - withheld));
  return { cashIn, expense, taxableIn, reserve, usable: cashIn - expense - reserve, nonTaxableIn };
}

/** ความมั่นใจของข้อมูล: สัดส่วนวันในเดือนที่มีการจดอย่างน้อย 1 รายการ + จำนวนรายการรอยืนยัน */
export function dataConfidence(txs: Tx[], today = new Date()) {
  const month = ymd(today).slice(0, 7);
  const days = new Set(txs.filter((x) => x.date.startsWith(month)).map((x) => x.date));
  const elapsed = today.getDate();
  const pct = Math.min(100, Math.round((days.size / elapsed) * 100));
  const unknown = txs.filter((x) => x.kind === "income" && (x.incomeType ?? "unknown") === "unknown").length;
  return { pct, loggedDays: days.size, elapsed, unknown };
}

export function weekSummary(txs: Tx[], today = new Date()) {
  const start = new Date(today);
  start.setDate(start.getDate() - 6);
  const s = ymd(start);
  const e = ymd(today);
  let income = 0,
    expense = 0;
  for (const x of txs) {
    if (x.date < s || x.date > e) continue;
    if (x.kind === "income") income += x.amount - (x.withheld ?? 0);
    else expense += x.amount;
  }
  return { income, expense };
}

export { getRules };
