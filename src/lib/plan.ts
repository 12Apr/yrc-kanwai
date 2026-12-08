import type { Pile } from "./types";

/**
 * วางแผนการเงินจากข้อความ: ผู้ใช้เล่าค่าใช้จ่าย (รายวัน/สัปดาห์/เดือน/ปี) → แยกเป็นหมวด → สร้างกองเงิน
 * ตัวเลขทั้งหมดคูณ/บวกด้วยโค้ดนี้ ไม่ให้ AI คิดเลข (AI ใช้แค่แยกประโยคเป็นรายการ)
 */
export type Per = "day" | "week" | "month" | "year";
export type PlanItem = { name: string; group: string; amount: number; per: Per };

export const DAYS_PER_MONTH = 30;
export const GROUPS = [
  "ที่อยู่อาศัย",
  "อาหาร",
  "เดินทาง",
  "สาธารณูปโภคและเน็ต",
  "ผ่อนชำระ",
  "การศึกษา",
  "สุขภาพ",
  "ครอบครัว",
  "เงินออมและลงทุน",
  "บันเทิงและช้อปปิ้ง",
  "อื่น ๆ",
] as const;

const GROUP_RULES: [string, RegExp][] = [
  ["ผ่อนชำระ", /ผ่อน|หนี้|ดอกเบี้ย|บัตรเครดิต|กู้|งวด/],
  ["ที่อยู่อาศัย", /ห้อง|หอ|เช่า|คอนโด|บ้าน|ส่วนกลาง/],
  ["สาธารณูปโภคและเน็ต", /ค่าน้ำ|ค่าไฟ|น้ำประปา|ไฟฟ้า|เน็ต|อินเทอร์เน็ต|wifi|ไวไฟ|มือถือ|โทรศัพท์|ค่าโทร|ซิม|แพ็กเกจ|แก๊ส/i],
  ["เดินทาง", /รถ|เดินทาง|น้ำมัน|bts|mrt|เมล์|แท็กซี่|วิน|grab|แกร็บ|มอไซค์|มอเตอร์ไซค์|ทางด่วน|จอด|เรือ/i],
  ["การศึกษา", /เรียน|ค่าเทอม|คอร์ส|หนังสือ|ติว|อบรม|สอบ/],
  ["สุขภาพ", /หมอ|ยา|โรงพยาบาล|ประกัน|ฟิตเนส|ตรวจ|ทันตกรรม|ฟัน|สุขภาพ/],
  ["ครอบครัว", /ให้แม่|ให้พ่อ|ส่งให้|ครอบครัว|พ่อแม่|ลูก|เลี้ยง|ผู้ปกครอง/],
  ["เงินออมและลงทุน", /ออม|ฉุกเฉิน|ลงทุน|กองทุน|หุ้น|สะสม|ฝาก/],
  ["อาหาร", /ข้าว|อาหาร|กิน|กาแฟ|ขนม|น้ำดื่ม|ชา|มื้อ|ตลาด|เซเว่น|ชานม|ก๋วยเตี๋ยว|เครื่องดื่ม/],
  ["บันเทิงและช้อปปิ้ง", /เที่ยว|หนัง|เกม|เล่น|ปาร์ตี้|สตรีม|netflix|spotify|youtube|ดูซีรีส์|ช้อป|เสื้อผ้า|ของใช้|เครื่องสำอาง|ทำผม|สังสรรค์|เหล้า|เบียร์/i],
];

export function groupOf(name: string): string {
  for (const [g, re] of GROUP_RULES) if (re.test(name)) return g;
  return "อื่น ๆ";
}

const MULT: Record<string, number> = { k: 1e3, K: 1e3, พัน: 1e3, หมื่น: 1e4, แสน: 1e5 };
const PER_WORDS: [RegExp, Per][] = [
  [/วันละ|ทุกวัน|รายวัน|ต่อวัน|\/\s*วัน/, "day"],
  [/สัปดาห์ละ|อาทิตย์ละ|รายสัปดาห์|ต่อสัปดาห์|ต่ออาทิตย์|\/\s*(สัปดาห์|อาทิตย์)/, "week"],
  [/ปีละ|รายปี|ต่อปี|\/\s*ปี/, "year"],
  [/เดือนละ|รายเดือน|ต่อเดือน|\/\s*เดือน/, "month"],
];
const FILLER = /(วันละ|ทุกวัน|รายวัน|สัปดาห์ละ|อาทิตย์ละ|รายสัปดาห์|ปีละ|รายปี|เดือนละ|รายเดือน|ประมาณ|ราว ๆ|ราวๆ|แล้วก็|และ|กับ|มี|ใช้|จ่าย|บาท|ต่อ|ละ)/g;

/** กฎล้วน: อ่านข้อความเช่น "ค่าห้อง 6000 ข้าววันละ 150 เน็ต 600" */
export function parsePlan(text: string): PlanItem[] {
  const items: PlanItem[] = [];
  const re = /([^\d\n,;，+]*?)(\d[\d,]*(?:\.\d+)?)\s*(k|K|พัน|หมื่น|แสน)?\s*(บาท)?\s*((?:\/|ต่อ)\s*(?:วัน|สัปดาห์|อาทิตย์|เดือน|ปี))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text.slice(0, 600))) && items.length < 30) {
    const amount = parseFloat(m[2].replace(/,/g, "")) * (m[3] ? MULT[m[3]] : 1);
    if (!(amount > 0) || amount > 1e7) continue;
    const ctx = `${m[1]} ${m[5] ?? ""}`;
    const per = PER_WORDS.find(([r]) => r.test(ctx))?.[1] ?? "month";
    const name = m[1].replace(FILLER, " ").replace(/[\s:：\-–()]+/g, " ").trim().slice(0, 40) || "รายการ";
    items.push({ name, group: groupOf(name), amount, per });
  }
  return items;
}

/** แปลงเป็นยอดต่อเดือน (ปัดเป็นบาท) */
export function monthlyOf(i: Pick<PlanItem, "amount" | "per">): number {
  const f = i.per === "day" ? DAYS_PER_MONTH : i.per === "week" ? 52 / 12 : i.per === "year" ? 1 / 12 : 1;
  return Math.round(i.amount * f);
}

const PER_TH: Record<Per, string> = { day: "วัน", week: "สัปดาห์", month: "เดือน", year: "ปี" };
export const describe = (i: PlanItem) => `${i.name} ${i.amount.toLocaleString("th-TH")}/${PER_TH[i.per]}`;

export function totalMonthly(items: PlanItem[]): number {
  return items.reduce((a, i) => a + monthlyOf(i), 0);
}

/** รวมรายการเป็นกอง (หนึ่งหมวด = หนึ่งกอง) แล้วรวมเข้ากองเดิม: ชื่อซ้ำให้ทับ */
export function buildPiles(items: PlanItem[], existing: Pile[], mkId: () => string): Pile[] {
  const by = new Map<string, { sum: number; notes: string[] }>();
  for (const it of items) {
    const g = by.get(it.group) ?? { sum: 0, notes: [] };
    g.sum += monthlyOf(it);
    g.notes.push(describe(it));
    by.set(it.group, g);
  }
  const incoming = [...by.entries()].map(([name, g]) => ({ name, value: g.sum, note: g.notes.join(" · ").slice(0, 160) }));
  const names = new Set(incoming.map((x) => x.name));
  const kept = existing.filter((p) => !names.has(p.name));
  return [...kept, ...incoming.map((x) => ({ id: mkId(), name: x.name, mode: "amount" as const, value: x.value, note: x.note }))];
}

/** ตรวจผลจาก AI ให้ได้รูปแบบที่ปลอดภัยเท่านั้น */
export function sanitizePlanItems(raw: unknown): PlanItem[] | null {
  const arr = Array.isArray(raw) ? raw : null;
  if (!arr || !arr.length) return null;
  const out: PlanItem[] = [];
  for (const r of arr.slice(0, 30)) {
    const o = r as Record<string, unknown>;
    const amount = Number(o?.amount);
    const name = typeof o?.name === "string" ? o.name.trim().slice(0, 40) : "";
    if (!name || !(amount > 0) || amount > 1e7) return null;
    const per: Per = o.per === "day" || o.per === "week" || o.per === "year" ? o.per : "month";
    const group = typeof o.group === "string" && (GROUPS as readonly string[]).includes(o.group) ? o.group : groupOf(name);
    out.push({ name, group, amount, per });
  }
  return out;
}