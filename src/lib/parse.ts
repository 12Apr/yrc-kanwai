import { EXPENSE_CATEGORIES, INCOME_TYPE_INFO, type IncomeType } from "./types";

export type Parsed = {
  kind: "income" | "expense";
  amount: number;
  category: string;
  incomeType?: IncomeType;
  withheld?: number;
  note: string;
  /** low = ระบบไม่แน่ใจ ต้องให้ผู้ใช้ตรวจ/เลือกก่อนบันทึก */
  confidence: "high" | "low";
  source: "rules" | "ai";
};

const THAI_DIGITS = "๐๑๒๓๔๕๖๗๘๙";
const normalizeDigits = (s: string) => s.replace(/[๐-๙]/g, (c) => String(THAI_DIGITS.indexOf(c)));

function extractAmount(text: string): number {
  const t = normalizeDigits(text).replace(/หัก[^\d]*\d+(\.\d+)?\s*%/g, " ");
  const m = [...t.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(k|K|พัน|หมื่น|แสน)?/g)];
  let best = 0;
  for (const x of m) {
    let n = parseFloat(x[1].replace(/,/g, ""));
    if (!isFinite(n)) continue;
    const u = x[2];
    if (u === "k" || u === "K" || u === "พัน") n *= 1000;
    else if (u === "หมื่น") n *= 10000;
    else if (u === "แสน") n *= 100000;
    if (n > best) best = n;
  }
  return best;
}

const EXPENSE_RULES: [string, RegExp][] = [
  ["อาหาร", /(กาแฟ|ข้าว|อาหาร|กิน|ชา|ขนม|ร้านอาหาร|เครื่องดื่ม|ส้มตำ|หมูกระทะ|buffet)/i],
  ["เดินทาง", /(แท็กซี่|รถไฟ|bts|mrt|วิน|น้ำมัน|grab|bolt|ค่ารถ|เดินทาง|ทางด่วน)/i],
  ["ที่พัก", /(ค่าห้อง|ค่าเช่าห้อง|ค่าเช่าบ้าน|หอพัก|คอนโด)/],
  ["บิล/สาธารณูปโภค", /(ค่าไฟ|ค่าน้ำ|อินเทอร์เน็ต|เน็ต|ค่าโทรศัพท์|ค่าเน็ต|บิล)/],
  ["ต้นทุนงาน", /(ต้นทุน|วัตถุดิบ|ค่าโฆษณา|ค่าแพ็ก|ค่าส่ง|ซอฟต์แวร์|subscription|โดเมน|ค่าอุปกรณ์งาน|ค่าจ้างช่วง|จ้างช่วง|จ้างตัดต่อ|จ้างช่าง|จ้างพนักงาน)/i],
  ["สุขภาพ", /(หมอ|ยา|โรงพยาบาล|ฟิตเนส|คลินิก|ทันตกรรม|ฟัน)/],
  ["บันเทิง", /(หนัง|เกม|netflix|spotify|คอนเสิร์ต|เที่ยว)/i],
  ["ช้อปปิ้ง", /(เสื้อ|กางเกง|รองเท้า|ช้อป|shopee|lazada|ซื้อของ)/i],
];

function expenseCategory(t: string): string {
  for (const [cat, re] of EXPENSE_RULES) if (re.test(t)) return cat;
  return "อื่น ๆ";
}

const INCOME_WORDS = /(ได้รับ|ได้ค่า|ได้เงิน|รับเงิน|รับค่า|เงินเข้า|โอนเข้า|โอนมา|โอนให้|ค่าจ้าง|เงินเดือน|ขายได้|ดอกเบี้ย|ปันผล|เก็บค่าเช่า|ได้ดอก|โบนัส|ลูกค้าจ่าย|ลูกค้าโอน|โอนคืน|คืนเงิน|คืนค่า|ขายของได้|ขายได้|ขายออก|ยอดขาย)/;
// เงินออกจากตัวเรา: ต้องตรวจก่อนคำฝั่งรายรับ เช่น "โอนให้เพื่อน" "ค่าจ้างช่วง"
const OUTGOING_WORDS = /(โอนให้|จ่ายให้|ค่าจ้างช่วง|จ้างช่วง|จ้างตัดต่อ|จ้างช่าง|จ้างพนักงาน|ซื้อ|ชำระ|จ่ายค่า)/;
const CLIENT_PAYS = /(ลูกค้า(จ่าย|โอน)|ได้รับ|รับเงิน|รับค่า)/;
const FAMILY = /(แม่|พ่อ|พี่|น้อง|ครอบครัว|ยาย|ตา|ป้า|ลุง|แฟน|ญาติ)/;

export function parseWithRules(input: string): Parsed {
  const text = normalizeDigits(input.trim());
  const amount = extractAmount(text);
  const incomeHit = INCOME_WORDS.test(text) || /(^|\s)\+/.test(text);
  const outgoingHit = OUTGOING_WORDS.test(text) && !CLIENT_PAYS.test(text);
  const isIncome = incomeHit && !outgoingHit;
  // ทั้งสองฝั่งชนกัน (เช่น "ได้ ... ซื้อ") ให้ผู้ใช้ตรวจ
  const conflict = incomeHit && outgoingHit;
  const wh = text.match(/หัก[^\d]*(\d+(?:\.\d+)?)\s*%/);
  const withheld = wh && amount ? Math.round((amount * parseFloat(wh[1])) / 100) : undefined;

  if (!isIncome) {
    return {
      kind: "expense",
      amount,
      category: expenseCategory(text),
      note: text,
      confidence: amount > 0 && !conflict ? "high" : "low",
      source: "rules",
    };
  }

  let type: IncomeType = "unknown";
  let confidence: "high" | "low" = "high";
  if (/(โอนระหว่างบัญชี|ย้ายเงิน|บัญชีตัวเอง|โอนเข้าบัญชีออมทรัพย์)/.test(text)) type = "own_transfer";
  else if (/(เพื่อน.*(คืน|หาร)|หารค่า|โอนคืน|คืนค่า)/.test(text)) type = "friend_repay";
  else if (/(คืนเงินยืม|คืนที่ยืม|ยืม)/.test(text)) type = "loan_return";
  else if (/(ยกเลิก|refund|คืนสินค้า|คืนเงินค่า)/i.test(text)) type = "refund";
  else if (FAMILY.test(text)) {
    // ครอบครัวโอนมา โดยปกติไม่นับ แต่ถ้าเป็น "ค่าจ้าง" ต้องให้ผู้ใช้ยืนยัน
    if (/(จ้าง|ค่าแรง|ทำงาน|ค่างาน)/.test(text)) {
      type = "unknown";
      confidence = "low";
    } else type = "family";
  } else if (/(เงินเดือน|โบนัส)/.test(text)) type = "salary";
  else if (/(ดอกเบี้ย|ปันผล)/.test(text)) type = "interest";
  else if (/(ค่าเช่า)/.test(text)) type = "rent";
  else if (/(ขาย|ร้าน|ออเดอร์|shopee|lazada|tiktok)/i.test(text)) type = "selling";
  else if (/(ค่าจ้าง|ลูกค้า|งาน|ฟรีแลนซ์|โปรเจกต์|โปรเจ็กต์|ออกแบบ|รับจ้าง|ตัดต่อ|เขียนโปรแกรม)/.test(text)) type = "freelance";
  else {
    type = "unknown";
    confidence = "low";
  }
  if (!amount) confidence = "low";

  return {
    kind: "income",
    amount,
    category: INCOME_TYPE_INFO[type].label,
    incomeType: type,
    withheld,
    note: text,
    confidence,
    source: "rules",
  };
}

/** ตรวจผลลัพธ์จาก AI ให้อยู่ในรูปที่ปลอดภัยก่อนใช้ */
export function sanitizeAi(raw: unknown, original: string): Parsed | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const kind = r.kind === "income" || r.kind === "expense" ? r.kind : null;
  const amount = typeof r.amount === "number" && isFinite(r.amount) && r.amount > 0 ? r.amount : 0;
  if (!kind || !amount) return null;
  const incomeType =
    typeof r.incomeType === "string" && r.incomeType in INCOME_TYPE_INFO ? (r.incomeType as IncomeType) : undefined;
  const category =
    kind === "income"
      ? INCOME_TYPE_INFO[incomeType ?? "unknown"].label
      : (EXPENSE_CATEGORIES as readonly string[]).includes(String(r.category))
        ? String(r.category)
        : "อื่น ๆ";
  const withheld = typeof r.withheld === "number" && r.withheld > 0 && r.withheld < amount ? Math.round(r.withheld) : undefined;
  return {
    kind,
    amount,
    category,
    incomeType: kind === "income" ? (incomeType ?? "unknown") : undefined,
    withheld: kind === "income" ? withheld : undefined,
    note: original,
    confidence: kind === "income" && (!incomeType || incomeType === "unknown") ? "low" : r.confidence === "low" ? "low" : "high",
    source: "ai",
  };
}