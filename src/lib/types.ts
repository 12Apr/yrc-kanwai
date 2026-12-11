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
  date: string;
  incomeType?: IncomeType;
  note?: string;
  withheld?: number;
  pile?: string;
};

export type Pile = { id: string; name: string; mode: "amount" | "percent"; value: number; note?: string };

export type Filing = {
  form: "90" | "91" | null;
  v: Record<string, string>;
  incomes?: ("salary" | "freelance" | "royalty" | "interest" | "rent" | "profMed" | "profOther" | "contract" | "selling")[];
  rows: { id: number; kind: import("./tax/config").ExtraKind; amount: string }[];
};

export type Profile = {
  displayName: string;
  avatar: string;
  taxYear: number;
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
  taxBucket: number;
  monthlyIncomeEstimate: number;
  openingIncome: number | null;
  checklist: Record<string, boolean>;
  piles: Pile[];
  pileBase: "cashIn" | "usable" | "custom";
  pileCustomBase: number;
  filing: Filing;
  learned: Record<string, string>;
};

export const DEFAULT_PROFILE: Profile = {
  displayName: "",
  avatar: "",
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