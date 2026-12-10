import type { Pile, Tx } from "./types";

const GROUPS: Record<string, RegExp> = {
  "อาหาร": /อาหาร|ข้าว|กิน|กาแฟ|เครื่องดื่ม/,
  "ที่พัก": /ที่อยู่อาศัย|ที่พัก|ห้อง|เช่า|บ้าน|คอนโด|หอ/,
  "บิล/สาธารณูปโภค": /สาธารณูปโภค|เน็ต|อินเทอร์เน็ต|ไฟ|น้ำ|บิล|โทรศัพท์/,
  "เดินทาง": /เดินทาง|น้ำมัน|รถ|ค่าโดยสาร/,
  "ลงทุน/ออม": /ออม|ลงทุน|กองทุน/,
  "สุขภาพ": /สุขภาพ|รักษา|ยา|หมอ/,
  "บันเทิง": /เที่ยว|บันเทิง|รางวัล|พักผ่อน|สนุก/,
  "ช้อปปิ้ง": /ช้อป|ของใช้|เสื้อผ้า/,
  "ต้นทุนงาน": /ต้นทุน|งาน|ธุรกิจ/,
  "อื่น ๆ": /อื่น|ทั่วไป|ประจำ/,
};

const words = (s: string) => s.split(/[\s/,.()]+/).filter((w) => w.length >= 2);

export function matchPile(t: Pick<Tx, "category" | "note">, piles: Pile[]): string | null {
  if (!piles.length) return null;
  const note = (t.note ?? "").toLowerCase();
  if (note) {
    const direct = piles.find((p) => words(p.name.toLowerCase()).some((w) => note.includes(w)));
    if (direct) return direct.id;
  }
  const re = GROUPS[t.category];
  if (re) {
    const hit = piles.find((p) => re.test(p.name));
    if (hit) return hit.id;
  }
  return null;
}

export function pileOf(t: Pick<Tx, "category" | "note" | "pile">, piles: Pile[]): string | null {
  if (t.pile && piles.some((p) => p.id === t.pile)) return t.pile;
  return matchPile(t, piles);
}