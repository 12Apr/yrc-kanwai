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

const PRIMARY_ORDER = ["salary", "freelance", "selling", "interest", "rent"] as const;
export type PrimaryType = (typeof PRIMARY_ORDER)[number];
export function primaryType(profile: Profile): PrimaryType {
  return PRIMARY_ORDER.find((t) => profile.sources.includes(t)) ?? "freelance";
}

function firstIncomeDate(txs: Tx[], year: number): string | null {
  let first: string | null = null;
  for (const x of txs) {
    if (x.kind !== "income" || !x.date.startsWith(String(year))) continue;
    if (INCOME_TYPE_INFO[x.incomeType ?? "unknown"].taxable === false) continue;
    if (!first || x.date < first) first = x.date;
  }
  return first;
}

export type OpeningSource = "none" | "user" | "assumed" | "missing";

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
  /** รายได้ช่วงก่อนเริ่มจดที่นำมารวม และที่มาของตัวเลข */
  opening: number;
  openingSource: OpeningSource;
  firstDate: string | null;
};

/**
 * คาดการณ์รายได้ทั้งปี = ที่จดแล้ว + (อัตรารายได้ต่อวันตั้งแต่เริ่มจด × วันที่เหลือของปี) + รายได้ช่วงก่อนเริ่มจด
 * ช่วงก่อนเริ่มจด (ถ้าเริ่มจดช้ากว่าต้นปีเกิน ~1 เดือน) ใช้ยอดที่ผู้ใช้ระบุ,
 * ถ้าไม่ระบุใช้รายได้ต่อเดือนจาก Onboarding ประมาณให้, ถ้าไม่มีทั้งสองอย่างจะแจ้งว่า "ขาดข้อมูล"
 */
export function estimateYear(txs: Tx[], profile: Profile, today = new Date()): YearEstimate {
  const year = today.getFullYear();
  const ytd = ytdTotals(txs, year);
  const isLeap = new Date(year, 1, 29).getMonth() === 1;
  const daysInYear = isLeap ? 366 : 365;
  const doy = dayOfYear(today);
  const remaining = Math.max(0, daysInYear - doy);

  const firstDate = firstIncomeDate(txs, year);
  let activeDays = 30;
  let gapDays = 0;
  if (firstDate) {
    const [fy, fm, fd] = firstDate.split("-").map(Number);
    const firstDoy = dayOfYear(new Date(fy, fm - 1, fd));
    activeDays = Math.max(30, doy - firstDoy + 1);
    gapDays = Math.max(0, firstDoy - 1);
  }
  const futureScale = 1 + remaining / activeDays; // ยอดที่จดแล้ว → ทั้งปี

  let opening = 0;
  let openingSource: OpeningSource = "none";
  if (profile.openingIncome != null) {
    opening = Math.max(0, profile.openingIncome);
    openingSource = "user";
  } else if (firstDate && gapDays > 31) {
    if (profile.monthlyIncomeEstimate > 0) {
      opening = profile.monthlyIncomeEstimate * (gapDays / 30.4);
      openingSource = "assumed";
    } else openingSource = "missing";
  }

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
  const pt = primaryType(profile);

  const calc = (mult: number, includeUnknown: boolean) => {
    const base = {
      salary: ytd.salary * futureScale,
      // เงินที่ยังไม่แน่ใจ: กันเผื่อโดยนับเป็นงานอิสระ (ค่าสูง/กลาง) ไม่นับในค่าต่ำ
      freelance: (ytd.freelance + (includeUnknown ? ytd.unknown : 0)) * futureScale,
      selling: ytd.selling * futureScale,
      interest: ytd.interest * futureScale,
      rent: ytd.rent * futureScale,
    };
    base[pt] += opening;
    return calculateTax(
      {
        salary: base.salary * mult,
        freelance: base.freelance * mult,
        selling: base.selling * mult,
        interest: base.interest * mult,
        rent: base.rent * mult,
        sellingMode: profile.sellingExpenseMode,
        sellingActualExpense: ytd.actualCost * futureScale * mult,
        deductions,
        withheld: ytd.withheld * futureScale * mult,
      },
      profile.taxYear,
    );
  };

  const low = calc(0.85, false);
  const mid = calc(1, true);
  const high = calc(1.15, true);

  const ytdTaxable = ytd.salary + ytd.freelance + ytd.selling + ytd.interest + ytd.rent + ytd.unknown;
  const reserveRate = high.assessable > 0 ? high.tax / high.assessable : 0;
  const bucketTarget = Math.max(0, Math.round(reserveRate * (ytdTaxable + opening) - ytd.withheld));
  const unknownCount = txs.filter((x) => x.kind === "income" && (x.incomeType ?? "unknown") === "unknown").length;

  return { low, mid, high, reserveRate, ytd, ytdTaxable, ytdWithheld: ytd.withheld, bucketTarget, unknownCount, opening, openingSource, firstDate };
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