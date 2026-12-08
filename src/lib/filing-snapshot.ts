import type { TaxInput, TaxResult } from "./tax/calculateTax";

/**
 * "แบบ" = ภาพนิ่งของตัวเลขที่ผู้ใช้กรอกในตัวช่วย ภ.ง.ด.90/91 + ผลคำนวณจากโค้ด ณ ตอนที่สร้าง
 * ใช้ส่งให้แชตบอทตรวจ (AI ดูได้ ไม่คำนวณใหม่) ไม่มีชื่อ-นามสกุล เลขบัตร หรือเลขบัญชี
 */
export const MAX_FILINGS = 3;
export const INCOME_KEYS = ["salary", "freelance", "royalty", "interest", "rent", "profMed", "profOther", "contract", "selling"] as const;
export type IncomeKey = (typeof INCOME_KEYS)[number];
export const INCOME_LABEL: Record<IncomeKey, string> = {
  salary: "เงินเดือน 40(1)",
  freelance: "งานอิสระ 40(2)",
  royalty: "ลิขสิทธิ์ 40(3)",
  interest: "ดอกเบี้ย/ปันผล 40(4)",
  rent: "ค่าเช่า 40(5)",
  profMed: "วิชาชีพอิสระ-แพทย์ 40(6)",
  profOther: "วิชาชีพอิสระอื่น 40(6)",
  contract: "รับเหมา 40(7)",
  selling: "ขายของ/ธุรกิจ 40(8)",
};

export type FilingSnapshot = {
  v: 1;
  taxYear: number;
  form: "90" | "91";
  mode: "flat" | "actual";
  income: Record<IncomeKey, number>;
  withheld: number;
  actualCost: number;
  spouse: boolean;
  children: number;
  childrenNew: number;
  parents: number;
  disabledCare: number;
  socialSecurity: number;
  lifeInsurance: number;
  extras: { kind: string; label: string; entered: number; allowed: number; limited: boolean }[];
  result: { assessable: number; expenseDeduction: number; deductionsTotal: number; netIncome: number; tax: number; minimumTaxApplied: boolean; payable: number; refund: number };
  rulesVerified: boolean;
  /** ยอดที่จดไว้ในแอปปีนี้ (ใช้เทียบกับตัวเลขที่กรอกในแบบ) */
  recorded: { salary: number; freelance: number; selling: number; interest: number; rent: number; unknownTotal: number; unknownCount: number };
};

const pos = (n: unknown, max = 1e10) => (typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n * 100) / 100)) : 0);

export function buildSnapshot(a: {
  taxYear: number;
  form: "90" | "91";
  input: TaxInput;
  result: TaxResult;
  rulesVerified: boolean;
  recorded: FilingSnapshot["recorded"];
}): FilingSnapshot {
  const i = a.input;
  const r = a.result;
  return {
    v: 1,
    taxYear: a.taxYear,
    form: a.form,
    mode: i.sellingMode,
    income: {
      salary: pos(i.salary), freelance: pos(i.freelance), royalty: pos(i.royalty), interest: pos(i.interest), rent: pos(i.rent),
      profMed: pos(i.profMed), profOther: pos(i.profOther), contract: pos(i.contract), selling: pos(i.selling),
    },
    withheld: pos(i.withheld),
    actualCost: pos(i.sellingActualExpense),
    spouse: Boolean(i.deductions.married && i.deductions.spouseNoIncome),
    children: pos(i.deductions.children, 100),
    childrenNew: pos(i.deductions.childrenNew, 100),
    parents: pos(i.deductions.parents, 4),
    disabledCare: pos(i.deductions.disabledCare, 100),
    socialSecurity: pos(i.deductions.socialSecurity),
    lifeInsurance: pos(i.deductions.lifeInsurance),
    extras: r.extraLines.map((l) => ({ kind: l.kind, label: l.label, entered: pos(l.entered), allowed: pos(l.allowed), limited: l.limited })),
    result: {
      assessable: pos(r.assessable), expenseDeduction: pos(r.expenseDeduction), deductionsTotal: pos(r.deductionsTotal), netIncome: pos(r.netIncome),
      tax: pos(r.tax), minimumTaxApplied: r.minimumTaxApplied, payable: pos(r.payable), refund: pos(Math.max(0, r.withheld - r.tax)),
    },
    rulesVerified: a.rulesVerified,
    recorded: a.recorded,
  };
}

/** ข้อมูลยังไม่ครบ → สร้างแบบไม่ได้ (คืนรายการสิ่งที่ขาด) */
export function filingGaps(a: { form: "90" | "91"; jobs: string[]; income: Record<string, number>; salaryFilled: boolean }): string[] {
  const g: string[] = [];
  const total = INCOME_KEYS.reduce((s, k) => s + (a.income[k] ?? 0), 0);
  if (total <= 0) g.push("ยังไม่ได้กรอกเงินได้");
  if (a.form === "91" && INCOME_KEYS.some((k) => k !== "salary" && (a.income[k] ?? 0) > 0)) g.push("ภ.ง.ด.91 ใช้ได้เฉพาะเงินได้จากเงินเดือน เปลี่ยนเป็น ภ.ง.ด.90 หรือเอารายได้อื่นออก");
  for (const j of a.jobs) if ((INCOME_KEYS as readonly string[]).includes(j) && j !== "salary" && !(a.income[j] > 0)) g.push(`เลือกรายได้ประเภท "${INCOME_LABEL[j as IncomeKey]}" แต่ยังไม่ใส่จำนวน`);
  if (a.jobs.includes("salary") && !a.salaryFilled) g.push("เลือกรายได้เงินเดือนแต่ยังไม่ใส่เงินเดือน");
  return g;
}

export type Finding = { level: "warn" | "info"; text: string };
const f = (n: number) => Math.round(n).toLocaleString("th-TH");

/** ตรวจเบื้องต้นด้วยกฎ (ไม่ใช้ AI) ผลนี้แสดงให้ผู้ใช้เห็นเสมอและส่งให้ AI ใช้ประกอบ */
export function auditSnapshot(s: FilingSnapshot): Finding[] {
  const out: Finding[] = [];
  const rec = s.recorded;
  if (rec.unknownCount > 0) out.push({ level: "warn", text: `มีเงินเข้า ${rec.unknownCount} รายการ รวม ${f(rec.unknownTotal)} บาท ที่ยังไม่ยืนยันประเภท อาจเป็นเงินได้ที่ยังไม่ถูกนับในแบบ` });
  const pairs: [string, keyof FilingSnapshot["income"], number][] = [
    ["เงินเดือน", "salary", rec.salary], ["งานอิสระ", "freelance", rec.freelance], ["ขายของ", "selling", rec.selling], ["ดอกเบี้ย/ปันผล", "interest", rec.interest], ["ค่าเช่า", "rent", rec.rent],
  ];
  for (const [label, k, recorded] of pairs) {
    const filled = s.income[k];
    const base = Math.max(filled, recorded);
    if (base > 0 && Math.abs(filled - recorded) / base > 0.15) out.push({ level: "warn", text: `เงินได้${label}ในแบบ ${f(filled)} บาท ต่างจากที่จดไว้ในแอปปีนี้ ${f(recorded)} บาท (ต่างเกิน 15%) ควรทราบสาเหตุ เช่น มีรายได้ก่อนเริ่มจดหรือยังจดไม่ครบ` });
  }
  if (s.withheld > 0) out.push({ level: "info", text: `มีภาษีหัก ณ ที่จ่ายหรือชำระไว้แล้ว ${f(s.withheld)} บาท ต้องมีใบ 50 ทวิ หรือหลักฐานการชำระครบตามยอดนี้` });
  if (s.withheld > s.result.tax && s.result.tax >= 0 && s.withheld > 0) out.push({ level: "info", text: "ภาษีที่ถูกหักไว้มากกว่าภาษีทั้งปี จะได้ขอคืน ควรเตรียมข้อมูลพร้อมเพย์/บัญชีรับเงินคืน" });
  for (const e of s.extras) if (e.limited) out.push({ level: "warn", text: `ลดหย่อน "${e.label}" กรอก ${f(e.entered)} บาท แต่ใช้สิทธิได้ ${f(e.allowed)} บาท (ติดเพดาน) ตรวจว่ากรอกถูกและมีเอกสาร` });
  for (const e of s.extras) if (e.entered > 0 && !e.limited) out.push({ level: "info", text: `ลดหย่อน "${e.label}" ${f(e.allowed)} บาท ต้องมีเอกสารยืนยัน` });
  if (s.income.selling > 0 && s.mode === "actual") out.push({ level: "warn", text: `หักค่าใช้จ่ายขายของแบบตามจริง ${f(s.actualCost)} บาท ต้องมีหลักฐานต้นทุนครบ ถ้าไม่มีควรใช้แบบเหมา` });
  if (s.income.selling > 0 && s.mode === "flat" && s.actualCost > 0) out.push({ level: "info", text: `ใช้แบบหักเหมา แม้มีต้นทุนที่จดไว้ ${f(s.actualCost)} บาท (ระบบเลือกแบบที่ภาษีน้อยกว่า)` });
  if (s.income.rent > 0 || s.income.selling > 0 || s.income.contract > 0) out.push({ level: "info", text: "เงินได้ประเภท 5–8 อาจต้องยื่นภาษีครึ่งปี (ภ.ง.ด.94) ช่วง ก.ค.–ก.ย. แอปนี้ยังไม่ตรวจเรื่องนี้ ควรเช็กว่ายื่นไว้แล้วหรือไม่" });
  if (s.form === "90" && INCOME_KEYS.every((k) => k === "salary" || s.income[k] === 0)) out.push({ level: "info", text: "มีเงินเดือนอย่างเดียว ใช้ ภ.ง.ด.91 ได้ (ภ.ง.ด.90 ก็ใช้ได้)" });
  if (s.result.minimumTaxApplied) out.push({ level: "info", text: "ผลคิดตามภาษีขั้นต่ำ 0.5% ของเงินได้พึงประเมิน" });
  if (!s.rulesVerified) out.push({ level: "warn", text: `กฎภาษีปี ${s.taxYear} ในแอปยังไม่ได้ตรวจกับประกาศกรมสรรพากรครบ ผลคำนวณเป็นประมาณการ ควรเทียบกับเครื่องคำนวณของกรมสรรพากรก่อนยื่น` });
  return out;
}

/** ชุดตัวเลขที่ปรากฏในแบบ (ใช้ให้ตัวตรวจคำตอบ AI อนุญาตให้ "อ้างถึง" ตัวเลขเหล่านี้ได้) */
export function snapshotNumbers(s: FilingSnapshot): Set<string> {
  const set = new Set<string>();
  const add = (n: number) => {
    if (!Number.isFinite(n)) return;
    set.add(String(Math.round(n)));
    set.add(String(n));
  };
  Object.values(s.income).forEach(add);
  [s.withheld, s.actualCost, s.socialSecurity, s.lifeInsurance, ...Object.values(s.result).filter((x): x is number => typeof x === "number")].forEach(add);
  s.extras.forEach((e) => (add(e.entered), add(e.allowed)));
  Object.values(s.recorded).forEach(add);
  return set;
}

const NUM_FIELDS_RESULT = ["assessable", "expenseDeduction", "deductionsTotal", "netIncome", "tax", "payable", "refund"] as const;

/** ตรวจ/สร้าง snapshot ใหม่จากข้อมูลที่ไคลเอนต์ส่งมา (กัน JSON แปลก ๆ และข้อความยาว) */
export function sanitizeSnapshot(raw: unknown): FilingSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.v !== 1 || (r.form !== "90" && r.form !== "91") || (r.mode !== "flat" && r.mode !== "actual")) return null;
  const year = r.taxYear;
  if (typeof year !== "number" || !Number.isInteger(year) || year < 2560 || year > 2700) return null;
  const inc = (r.income ?? {}) as Record<string, unknown>;
  const income = Object.fromEntries(INCOME_KEYS.map((k) => [k, pos(inc[k])])) as Record<IncomeKey, number>;
  const res = (r.result ?? {}) as Record<string, unknown>;
  const result = Object.fromEntries(NUM_FIELDS_RESULT.map((k) => [k, pos(res[k])])) as Record<(typeof NUM_FIELDS_RESULT)[number], number>;
  const rec = (r.recorded ?? {}) as Record<string, unknown>;
  const recorded = {
    salary: pos(rec.salary), freelance: pos(rec.freelance), selling: pos(rec.selling), interest: pos(rec.interest), rent: pos(rec.rent),
    unknownTotal: pos(rec.unknownTotal), unknownCount: pos(rec.unknownCount, 1e6),
  };
  const extrasRaw = Array.isArray(r.extras) ? r.extras.slice(0, 30) : [];
  const extras = extrasRaw.map((e) => {
    const o = (e ?? {}) as Record<string, unknown>;
    const clean = (s: unknown, n: number) => (typeof s === "string" ? s.replace(/[\r\n]+/g, " ").slice(0, n) : "");
    return { kind: clean(o.kind, 30), label: clean(o.label, 60), entered: pos(o.entered), allowed: pos(o.allowed), limited: Boolean(o.limited) };
  });
  return {
    v: 1,
    taxYear: year,
    form: r.form,
    mode: r.mode,
    income,
    withheld: pos(r.withheld),
    actualCost: pos(r.actualCost),
    spouse: Boolean(r.spouse),
    children: pos(r.children, 100),
    childrenNew: pos(r.childrenNew, 100),
    parents: pos(r.parents, 4),
    disabledCare: pos(r.disabledCare, 100),
    socialSecurity: pos(r.socialSecurity),
    lifeInsurance: pos(r.lifeInsurance),
    extras,
    result: { ...result, minimumTaxApplied: Boolean(res.minimumTaxApplied) },
    rulesVerified: Boolean(r.rulesVerified),
    recorded,
  };
}