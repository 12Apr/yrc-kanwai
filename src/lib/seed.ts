import { todayStr } from "./tax/estimate";
import { DEFAULT_PROFILE, type Profile, type Tx } from "./types";

const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return todayStr(d);
};

/** ข้อมูลตัวอย่างสมมติ สำหรับสาธิต: พนักงานประจำ + งานเสริมฟรีแลนซ์ + ลงทุน (ดอกเบี้ย/ปันผล) */
export function seedData(): { profile: Profile; txs: Omit<Tx, "id">[] } {
  const profile: Profile = {
    ...DEFAULT_PROFILE,
    onboarded: true,
    sources: ["salary", "freelance", "interest"],
    marital: "single",
    socialSecurity: 10500,
    lifeInsurance: 24000,
    taxBucket: 15000,
    monthlyIncomeEstimate: 55000,
  };
  const txs: Omit<Tx, "id">[] = [];
  // รายการย้อนหลัง 11 เดือน
  for (let m = 0; m < 11; m++) {
    const base = m * 30 + 3;
    // เงินเดือนประจำ (นายจ้างหักภาษี ณ ที่จ่ายรายเดือน)
    txs.push({ kind: "income", amount: 45000, category: "เงินเดือน", date: daysAgo(base + 4), incomeType: "salary", note: "เงินเดือน", withheld: 1200 });
    // งานเสริมฟรีแลนซ์ (บางเดือนลูกค้าหัก 3%)
    txs.push({ kind: "income", amount: 8000 + (m % 3) * 2500, category: "ค่าจ้างงานอิสระ", date: daysAgo(base + 11), incomeType: "freelance", note: "งานออกแบบเสริม", withheld: m % 2 ? 0 : 240 });
    // เงินจากครอบครัว (ไม่นับเป็นรายได้ภาษี)
    txs.push({ kind: "income", amount: 3000, category: "เงินจากครอบครัว", date: daysAgo(base + 15), incomeType: "family", note: "แม่โอนมาให้" });
    // ดอกเบี้ยออมทรัพย์ (ธนาคารหักภาษี 15%) ทุก 6 เดือน และปันผลกองทุน/หุ้น (หัก 10%) ทุกไตรมาส
    if (m % 6 === 2) txs.push({ kind: "income", amount: 600, category: "ดอกเบี้ย/ปันผล", date: daysAgo(base + 8), incomeType: "interest", note: "ดอกเบี้ยเงินฝากออมทรัพย์", withheld: 90 });
    if (m % 3 === 1) txs.push({ kind: "income", amount: 2400, category: "ดอกเบี้ย/ปันผล", date: daysAgo(base + 9), incomeType: "interest", note: "ปันผลกองทุน/หุ้น", withheld: 240 });
    // รายจ่ายประจำ
    txs.push({ kind: "expense", amount: 9000, category: "ที่พัก", date: daysAgo(base + 5), note: "ค่าห้อง" });
    txs.push({ kind: "expense", amount: 9000, category: "อาหาร", date: daysAgo(base + 7), note: "อาหารทั้งสัปดาห์" });
    txs.push({ kind: "expense", amount: 3000, category: "เดินทาง", date: daysAgo(base + 12), note: "ค่าเดินทาง" });
    txs.push({ kind: "expense", amount: 2500, category: "บิล/สาธารณูปโภค", date: daysAgo(base + 15), note: "ค่าไฟ+เน็ต" });
    txs.push({ kind: "expense", amount: 1500, category: "ต้นทุนงาน", date: daysAgo(base + 9), note: "ซอฟต์แวร์/อุปกรณ์งานเสริม" });
    // ลงทุนสะสมรายเดือน
    txs.push({ kind: "expense", amount: 5000, category: "ลงทุน/ออม", date: daysAgo(base + 6), note: "ซื้อกองทุนรายเดือน (DCA)" });
  }
  // เดือนนี้: ให้เห็นภาพ "เงินที่ใช้ได้จริง" และกรณีที่ต้องยืนยันประเภท
  txs.push({ kind: "income", amount: 45000, category: "เงินเดือน", date: daysAgo(1), incomeType: "salary", note: "เงินเดือน", withheld: 1200 });
  txs.push({ kind: "income", amount: 12000, category: "ค่าจ้างงานอิสระ", date: daysAgo(2), incomeType: "freelance", note: "ค่าออกแบบเว็บไซต์ลูกค้า", withheld: 360 });
  txs.push({ kind: "income", amount: 3000, category: "เงินจากครอบครัว", date: daysAgo(2), incomeType: "family", note: "แม่โอนมาให้" });
  txs.push({ kind: "income", amount: 5000, category: "ยังไม่แน่ใจ (รอยืนยัน)", date: daysAgo(1), incomeType: "unknown", note: "พี่โอนค่าจ้างทำโปสเตอร์" });
  txs.push({ kind: "expense", amount: 9000, category: "ที่พัก", date: daysAgo(3), note: "ค่าห้อง" });
  txs.push({ kind: "expense", amount: 5000, category: "ลงทุน/ออม", date: daysAgo(3), note: "ซื้อกองทุนรายเดือน (DCA)" });
  txs.push({ kind: "expense", amount: 80, category: "อาหาร", date: daysAgo(0), note: "กาแฟ" });
  txs.push({ kind: "expense", amount: 320, category: "อาหาร", date: daysAgo(2), note: "ข้าวเย็น" });
  return { profile, txs };
}