export type IncomeType =
  | "salary"
  | "freelance"
  | "selling"
  | "interest"
  | "rent"
  | "family"
  | "own_transfer"
  | "friend_repay"
  | "loan_return"
  | "refund"
  | "unknown";

/** true = นับเป็นเงินได้พึงประเมิน, false = ไม่นับ, "ask" = ต้องให้ผู้ใช้ยืนยัน (ระบบกันเผื่อไว้ก่อน) */
export const INCOME_TYPE_INFO: Record<IncomeType, { label: string; taxable: boolean | "ask"; hint: string }> = {
  salary: { label: "เงินเดือน", taxable: true, hint: "เงินได้ 40(1)" },
  freelance: { label: "ค่าจ้างงานอิสระ", taxable: true, hint: "เงินได้ 40(2)" },
  selling: { label: "รายได้ขายของ", taxable: true, hint: "เงินได้ 40(8)" },
  interest: { label: "ดอกเบี้ย/ปันผล", taxable: true, hint: "เงินได้ 40(4)" },
  rent: { label: "ค่าเช่า", taxable: true, hint: "เงินได้ 40(5)" },
  family: { label: "เงินจากครอบครัว", taxable: false, hint: "ไม่นับ (ถ้าไม่ใช่ค่าจ้าง)" },
  own_transfer: { label: "โอนระหว่างบัญชีตัวเอง", taxable: false, hint: "ไม่นับ" },
  friend_repay: { label: "เพื่อนโอนคืน/หารค่าอาหาร", taxable: false, hint: "ไม่นับ" },
  loan_return: { label: "คืนเงินยืม", taxable: false, hint: "ไม่นับ" },
  refund: { label: "เงินคืนจากการยกเลิก", taxable: false, hint: "ไม่นับ" },
  unknown: { label: "ยังไม่แน่ใจ (รอยืนยัน)", taxable: "ask", hint: "ระบบกันภาษีเผื่อไว้ก่อน" },
};

export const INCOME_TYPES = Object.keys(INCOME_TYPE_INFO) as IncomeType[];

export const EXPENSE_CATEGORIES = [
  "อาหาร",
  "เดินทาง",
  "ที่พัก",
  "บิล/สาธารณูปโภค",
  "ช้อปปิ้ง",
  "สุขภาพ",
  "บันเทิง",
  "ต้นทุนงาน",
  "ลงทุน/ออม",
  "อื่น ๆ",
] as const;

export type Tx = {
  id: string;
  kind: "income" | "expense";
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  incomeType?: IncomeType;
  note?: string;
  /** ภาษีที่ถูกหัก ณ ที่จ่ายไว้แล้ว (เฉพาะรายรับ) */
  withheld?: number;
};

export type Pile = { id: string; name: string; mode: "amount" | "percent"; value: number; /** รายละเอียดที่มาของยอด เช่น ข้าว 150/วัน */ note?: string };

export type Filing = {
  form: "90" | "91" | null;
  /** ตัวเลขที่ผู้ใช้กรอกในหน้าเตรียมยื่น (เก็บเป็นข้อความ) */
  v: Record<string, string>;
  /** อาชีพ/ประเภทรายได้ที่เลือก (แบบ 90) ไม่ระบุ = ใช้ตามที่ตอบตอน Onboarding */
  incomes?: ("salary" | "freelance" | "royalty" | "interest" | "rent" | "profMed" | "profOther" | "contract" | "selling")[];
  rows: { id: number; kind: import("./tax/config").ExtraKind; amount: string }[];
};

export type Profile = {
  taxYear: number; // พ.ศ.
  onboarded: boolean;
  sources: IncomeType[];
  marital: "single" | "married" | "divorced";
  spouseNoIncome: boolean;
  children: number;
  parents: number;
  disabledCare: number;
  socialSecurity: number;
  lifeInsurance: number;
  otherDeductions: number;
  sellingExpenseMode: "flat" | "actual";
  /** เงินที่ผู้ใช้กันเข้า "ถังสำรองภาษี" แล้ว */
  taxBucket: number;
  /** รายได้ต่อเดือนโดยประมาณ (ตอบตอน Onboarding) ใช้ประมาณช่วงก่อนเริ่มจด */
  monthlyIncomeEstimate: number;
  /** รายได้ปีนี้ก่อนเริ่มใช้แอป null = ยังไม่ได้ระบุ */
  openingIncome: number | null;
  /** สถานะติ๊กในเช็กลิสต์เตรียมยื่นภาษี */
  checklist: Record<string, boolean>;
  /** กองเงินที่ผู้ใช้วางแผนแบ่ง (แค่แผน ไม่ได้แยกเงินจริง) */
  piles: Pile[];
  pileBase: "cashIn" | "usable" | "custom";
  pileCustomBase: number;
  /** แบบที่เลือกยื่น (ภ.ง.ด.90/91) และตัวเลขที่กรอก */
  filing: Filing;
  /** คำที่ระบบเรียนรู้จากที่ผู้ใช้แก้ เช่น "ไอศกรีม" → "expense:อาหาร" */
  learned: Record<string, string>;
};

export const DEFAULT_PROFILE: Profile = {
  taxYear: new Date().getFullYear() + 543,
  onboarded: false,
  sources: ["freelance"],
  marital: "single",
  spouseNoIncome: false,
  children: 0,
  parents: 0,
  disabledCare: 0,
  socialSecurity: 0,
  lifeInsurance: 0,
  otherDeductions: 0,
  sellingExpenseMode: "flat",
  taxBucket: 0,
  monthlyIncomeEstimate: 0,
  openingIncome: null,
  checklist: {},
  piles: [],
  pileBase: "usable",
  pileCustomBase: 0,
  filing: { form: null, v: {}, rows: [] },
  learned: {},
};