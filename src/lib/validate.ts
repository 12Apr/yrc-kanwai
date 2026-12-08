import { INCOME_TYPES, type IncomeType, type Profile, type Tx } from "./types";

type TxInput = Omit<Tx, "id">;
const isNum = (v: unknown, max = 1e9): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max;
const str = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : undefined);

/** ตรวจรายการจากไคลเอนต์ให้ได้รูปแบบที่ปลอดภัยเท่านั้น (partial = ใช้กับการแก้ไข) */
export function sanitizeTx(raw: unknown, partial = false): Partial<TxInput> | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const o: Partial<TxInput> = {};
  if (r.kind !== undefined) {
    if (r.kind !== "income" && r.kind !== "expense") return null;
    o.kind = r.kind;
  }
  if (r.amount !== undefined) {
    if (!isNum(r.amount)) return null;
    o.amount = r.amount;
  }
  if (r.category !== undefined) {
    const c = str(r.category, 60);
    if (!c) return null;
    o.category = c;
  }
  if (r.date !== undefined) {
    if (typeof r.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(r.date) || Number.isNaN(Date.parse(r.date))) return null;
    o.date = r.date;
  }
  if (r.incomeType !== undefined && r.incomeType !== null) {
    if (!INCOME_TYPES.includes(r.incomeType as IncomeType)) return null;
    o.incomeType = r.incomeType as IncomeType;
  }
  if (r.note !== undefined && r.note !== null) {
    const n = str(r.note, 300);
    if (n === undefined) return null;
    o.note = n;
  }
  if (r.withheld !== undefined && r.withheld !== null) {
    if (!isNum(r.withheld)) return null;
    o.withheld = r.withheld;
  }
  if (!partial && (!o.kind || o.amount === undefined || !o.category || !o.date)) return null;
  return o;
}

/** โปรไฟล์เป็น JSON ก้อนเดียว: ต้องเป็นอ็อบเจ็กต์และไม่ใหญ่เกินไป */
export function sanitizeProfile(raw: unknown): Partial<Profile> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  try {
    if (JSON.stringify(raw).length > 60_000) return null;
  } catch {
    return null;
  }
  return raw as Partial<Profile>;
}

/** ชื่อแบบ: 1–40 ตัวอักษร ไม่มีขึ้นบรรทัดใหม่ */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  return s.length >= 1 && s.length <= 40 ? s : null;
}