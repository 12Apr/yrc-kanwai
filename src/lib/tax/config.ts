/**
 * กฎภาษีเก็บเป็นข้อมูลต่อปีภาษี (พ.ศ.) ไม่ฝังในโค้ดคำนวณ
 * verified:false = ยังไม่ได้ตรวจกับประกาศกรมสรรพากรปีนั้น ต้องตรวจก่อนใช้งานจริง
 */
export type TaxRules = {
  verified: boolean;
  note: string;
  brackets: { upTo: number; rate: number }[];
  wageExpense: { rate: number; cap: number }; // 40(1)+40(2)
  sellingFlatRate: number; // 40(8) แบบเหมา (ตัวอย่าง: ปรับตามประเภทกิจการจริง)
  rentFlatRate: number; // 40(5) แบบเหมา (ตัวอย่าง)
  deductions: {
    personal: number;
    spouse: number;
    child: number;
    parent: number;
    maxParents: number;
    disabled: number;
    socialSecurityCap: number;
    lifeInsuranceCap: number;
  };
  alternativeMinimumTax: { enabled: boolean; rate: number; threshold: number };
};

const BASE: TaxRules = {
  verified: false,
  note: "ค่าตัวอย่างสำหรับเดโม ต้องตรวจกับประกาศกรมสรรพากรก่อนใช้งานจริง",
  brackets: [
    { upTo: 150_000, rate: 0 },
    { upTo: 300_000, rate: 0.05 },
    { upTo: 500_000, rate: 0.1 },
    { upTo: 750_000, rate: 0.15 },
    { upTo: 1_000_000, rate: 0.2 },
    { upTo: 2_000_000, rate: 0.25 },
    { upTo: 5_000_000, rate: 0.3 },
    { upTo: Infinity, rate: 0.35 },
  ],
  wageExpense: { rate: 0.5, cap: 100_000 },
  sellingFlatRate: 0.6,
  rentFlatRate: 0.3,
  deductions: {
    personal: 60_000,
    spouse: 60_000,
    child: 30_000,
    parent: 30_000,
    maxParents: 4,
    disabled: 60_000,
    socialSecurityCap: 9_000,
    lifeInsuranceCap: 100_000,
  },
  alternativeMinimumTax: { enabled: true, rate: 0.005, threshold: 120_000 },
};

export const TAX_YEARS: Record<number, TaxRules> = {
  2568: BASE,
  2569: { ...BASE, note: "ปี 2569 ใช้ค่าเดียวกับ 2568 ชั่วคราว ต้องตรวจประกาศใหม่" },
};

export function getRules(taxYear: number): TaxRules {
  return TAX_YEARS[taxYear] ?? TAX_YEARS[Math.max(...Object.keys(TAX_YEARS).map(Number))];
}
