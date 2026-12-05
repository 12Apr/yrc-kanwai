import { todayStr } from "./tax/estimate";
import { DEFAULT_PROFILE, type Profile, type Tx } from "./types";

const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return todayStr(d);
};

/** ข้อมูลตัวอย่างสมมติ สำหรับสาธิต: ฟรีแลนซ์ที่มีรายได้หลายทาง */
export function seedData(): { profile: Profile; txs: Omit<Tx, "id">[] } {
  const profile: Profile = {
    ...DEFAULT_PROFILE,
    onboarded: true,
    sources: ["freelance", "selling"],
    marital: "single",
    socialSecurity: 0,
    taxBucket: 15000,
    monthlyIncomeEstimate: 55000,
  };
  const txs: Omit<Tx, "id">[] = [];
  // รายรับย้อนหลัง 11 เดือน (ครอบคลุมต้นปีถึงปัจจุบัน) (ค่าจ้างงานอิสระรายเดือน + ขายของ + เงินจากแม่ที่ไม่นับภาษี)
  for (let m = 0; m < 11; m++) {
    const base = m * 30 + 3;
    txs.push({ kind: "income", amount: 42000 + (m % 2) * 8000, category: "ค่าจ้างงานอิสระ", date: daysAgo(base + 2), incomeType: "freelance", note: "ค่าออกแบบโลโก้ลูกค้า", withheld: m % 2 ? 0 : 1260 });
    txs.push({ kind: "income", amount: 12000 + (m % 3) * 1500, category: "รายได้ขายของ", date: daysAgo(base + 10), incomeType: "selling", note: "ขายของออนไลน์" });
    txs.push({ kind: "income", amount: 3000, category: "เงินจากครอบครัว", date: daysAgo(base + 14), incomeType: "family", note: "แม่โอนมาให้" });
    txs.push({ kind: "expense", amount: 9000, category: "ที่พัก", date: daysAgo(base + 5), note: "ค่าห้อง" });
    txs.push({ kind: "expense", amount: 4000, category: "ต้นทุนงาน", date: daysAgo(base + 9), note: "ค่าโฆษณา/แพ็กของ" });
    txs.push({ kind: "expense", amount: 9000, category: "อาหาร", date: daysAgo(base + 7), note: "อาหารทั้งสัปดาห์" });
    txs.push({ kind: "expense", amount: 3000, category: "เดินทาง", date: daysAgo(base + 12), note: "ค่าเดินทาง" });
    txs.push({ kind: "expense", amount: 2500, category: "บิล/สาธารณูปโภค", date: daysAgo(base + 15), note: "ค่าไฟ+เน็ต" });
  }
  // เดือนนี้: ให้เห็นภาพ "เงินที่ใช้ได้จริง" และกรณีที่ต้องยืนยันประเภท
  txs.push({ kind: "income", amount: 42000, category: "ค่าจ้างงานอิสระ", date: daysAgo(1), incomeType: "freelance", note: "ค่าออกแบบเว็บไซต์ลูกค้า", withheld: 1260 });
  txs.push({ kind: "income", amount: 3000, category: "เงินจากครอบครัว", date: daysAgo(2), incomeType: "family", note: "แม่โอนมาให้" });
  txs.push({ kind: "expense", amount: 9000, category: "ที่พัก", date: daysAgo(3), note: "ค่าห้อง" });
  txs.push({ kind: "expense", amount: 4000, category: "ต้นทุนงาน", date: daysAgo(3), note: "ค่าโฆษณา/แพ็กของ" });
  txs.push({ kind: "income", amount: 5000, category: "ยังไม่แน่ใจ (รอยืนยัน)", date: daysAgo(1), incomeType: "unknown", note: "พี่โอนค่าจ้างทำโปสเตอร์" });
  txs.push({ kind: "expense", amount: 80, category: "อาหาร", date: daysAgo(0), note: "กาแฟ" });
  txs.push({ kind: "expense", amount: 320, category: "อาหาร", date: daysAgo(2), note: "ข้าวเย็น" });
  return { profile, txs };
}