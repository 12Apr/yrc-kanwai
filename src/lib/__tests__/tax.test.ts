import { describe, expect, it } from "vitest";
import { calculateTax, progressiveTax, type TaxInput } from "../tax/calculateTax";
import { getRules } from "../tax/config";
import { estimateYear, monthSummary } from "../tax/estimate";
import { DEFAULT_PROFILE, type Tx } from "../types";

const rules = getRules(2568);
const none = { married: false, spouseNoIncome: false, children: 0, parents: 0, disabledCare: 0, socialSecurity: 0, lifeInsurance: 0, other: 0 };
const base: TaxInput = { salary: 0, freelance: 0, selling: 0, interest: 0, rent: 0, sellingMode: "flat", deductions: none, withheld: 0 };

describe("progressiveTax", () => {
  it("เงินได้สุทธิ 150,000 ยกเว้นภาษี", () => expect(progressiveTax(150_000, rules).tax).toBe(0));
  it("300,000 → 7,500", () => expect(progressiveTax(300_000, rules).tax).toBe(7_500));
  it("600,000 → 42,500 (ตัวอย่างอ้างอิงในรายงาน)", () => expect(progressiveTax(600_000, rules).tax).toBe(42_500));
  it("1,000,000 → 115,000", () => expect(progressiveTax(1_000_000, rules).tax).toBe(115_000));
});

describe("calculateTax", () => {
  it("เงินเดือน 50,000 x 12 + ประกันสังคม 9,000", () => {
    const r = calculateTax({ ...base, salary: 600_000, deductions: { ...none, socialSecurity: 9_000 } }, 2568);
    expect(r.netIncome).toBe(431_000);
    expect(r.tax).toBe(20_600);
  });

  it("ฟรีแลนซ์ 360,000/ปี", () => {
    const r = calculateTax({ ...base, freelance: 360_000 }, 2568);
    expect(r.netIncome).toBe(200_000);
    expect(r.tax).toBe(2_500);
    expect(r.minimumTaxApplied).toBe(false);
  });

  it("รายได้ต่ำกว่าเกณฑ์ไม่เสียภาษี", () => {
    expect(calculateTax({ ...base, freelance: 100_000 }, 2568).tax).toBe(0);
  });

  it("เหมา vs ตามจริงของรายได้ขายของ", () => {
    const flat = calculateTax({ ...base, selling: 1_000_000 }, 2568);
    const actual = calculateTax({ ...base, selling: 1_000_000, sellingMode: "actual", sellingActualExpense: 800_000 }, 2568);
    expect(actual.tax).toBeLessThan(flat.tax);
  });

  it("หัก ณ ที่จ่ายหักออกจากภาษีที่ต้องชำระ", () => {
    const r = calculateTax({ ...base, freelance: 600_000, withheld: 5_000 }, 2568);
    expect(r.payable).toBe(r.tax - 5_000);
  });

  it("ค่าลดหย่อนไม่ทำให้เงินได้สุทธิติดลบ", () => {
    const r = calculateTax({ ...base, freelance: 50_000, deductions: { ...none, other: 500_000 } }, 2568);
    expect(r.netIncome).toBe(0);
  });
});

describe("ภาษีขั้นต่ำ 0.5% (ม.48(2))", () => {
  it("เงินได้ 200,000 ภาษีขั้นต่ำไม่เกิน 5,000 → ยกเว้น ไม่ถูกนำมาคิด", () => {
    const r = calculateTax({ ...base, freelance: 200_000 }, 2568);
    expect(r.minimumTaxApplied).toBe(false);
    expect(r.tax).toBe(0);
  });
  it("เงินได้ 1,000,000 พอดี ภาษีขั้นต่ำ 5,000 → ยังได้รับยกเว้น", () => {
    expect(calculateTax({ ...base, freelance: 1_000_000, deductions: { ...none, other: 900_000 } }, 2568).minimumTaxApplied).toBe(false);
  });
  it("เงินได้ 2,000,000 ลดหย่อนมากจนภาษีขั้นบันไดต่ำกว่า 10,000 → ใช้ 0.5% = 10,000", () => {
    const r = calculateTax({ ...base, freelance: 2_000_000, deductions: { ...none, other: 1_700_000 } }, 2568);
    expect(r.taxByBrackets).toBeLessThan(10_000);
    expect(r.minimumTaxApplied).toBe(true);
    expect(r.tax).toBe(10_000);
  });
  it("เงินเดือนล้วนไม่ถูกคิดภาษีขั้นต่ำ", () => {
    expect(calculateTax({ ...base, salary: 3_000_000, deductions: { ...none, other: 2_900_000 } }, 2568).minimumTaxApplied).toBe(false);
  });
});

describe("ลดหย่อนบุตร และประกันชีวิตรวมสุขภาพ", () => {
  it("บุตร 30,000/คน และคนที่ 2+ เกิด 2561 ขึ้นไป 60,000/คน", () => {
    const t = (d: object) => calculateTax({ ...base, salary: 1_000_000, deductions: { ...none, ...d } }, 2568).deductionsTotal;
    expect(t({ children: 1 })).toBe(60_000 + 30_000);
    expect(t({ children: 1, childrenNew: 1 })).toBe(60_000 + 30_000 + 60_000);
  });
  it("ประกันชีวิต 90,000 + สุขภาพตนเอง 25,000 รวมไม่เกิน 100,000", () => {
    const r = calculateTax({ ...base, salary: 1_000_000, deductions: { ...none, lifeInsurance: 90_000, extras: [{ kind: "healthSelf", amount: 25_000 }] } }, 2568);
    expect(r.extraLines[0].allowed).toBe(10_000);
    expect(r.deductionsTotal).toBe(60_000 + 90_000 + 10_000);
  });
});

describe("เริ่มจดกลางปี", () => {
  const today = new Date(2026, 11, 5);
  const two: Tx[] = [
    { id: "1", kind: "income", amount: 30_000, category: "x", date: "2026-11-10", incomeType: "freelance" },
    { id: "2", kind: "income", amount: 30_000, category: "x", date: "2026-12-02", incomeType: "freelance" },
  ];
  const prof = { ...DEFAULT_PROFILE, taxYear: 2569 };

  it("ไม่รู้รายได้ก่อนหน้า → แจ้ง missing", () => {
    expect(estimateYear(two, prof, today).openingSource).toBe("missing");
  });

  it("ใช้รายได้ต่อเดือนจาก Onboarding ประมาณช่วงก่อนเริ่มจด", () => {
    const e = estimateYear(two, { ...prof, monthlyIncomeEstimate: 30_000 }, today);
    expect(e.openingSource).toBe("assumed");
    expect(e.mid.assessable).toBeGreaterThan(300_000);
    expect(e.mid.assessable).toBeLessThan(480_000);
  });

  it("ผู้ใช้ระบุยอดก่อนเริ่มจดเอง → ใช้ยอดนั้น", () => {
    const e = estimateYear(two, { ...prof, openingIncome: 250_000 }, today);
    expect(e.openingSource).toBe("user");
    expect(e.opening).toBe(250_000);
    expect(e.mid.assessable).toBeGreaterThan(250_000);
  });

  it("เริ่มจดเดือนธันวาคม เงินเดือน 30,000 → ก่อนหน้านับ 11 เดือน", () => {
    const dec: Tx[] = [{ id: "1", kind: "income", amount: 30_000, category: "x", date: "2026-12-02", incomeType: "salary" }];
    const e = estimateYear(dec, { ...prof, monthlyIncomeEstimate: 30_000 }, today);
    expect(e.opening).toBe(330_000);
    expect(e.openingSource).toBe("assumed");
  });

  it("ช่องรายได้ก่อนเริ่มจดเป็น 0 → ใช้ค่าจาก Onboarding", () => {
    const e = estimateYear(two, { ...prof, monthlyIncomeEstimate: 30_000, openingIncome: 0 }, today);
    expect(e.openingSource).toBe("assumed");
    expect(e.opening).toBe(300_000);
  });

  it("จดมาตั้งแต่ต้นปี → ไม่ต้องเดาช่วงก่อนหน้า", () => {
    const full: Tx[] = [{ id: "1", kind: "income", amount: 30_000, category: "x", date: "2026-01-10", incomeType: "freelance" }, ...two];
    expect(estimateYear(full, prof, today).openingSource).toBe("none");
  });
});

describe("estimateYear + monthSummary", () => {
  const today = new Date(2026, 5, 30);
  const txs: Tx[] = [
    { id: "1", kind: "income", amount: 30_000, category: "x", date: "2026-06-05", incomeType: "freelance" },
    { id: "2", kind: "income", amount: 3_000, category: "x", date: "2026-06-10", incomeType: "family" },
    { id: "3", kind: "expense", amount: 18_000, category: "อาหาร", date: "2026-06-12" },
  ];
  const est = estimateYear(txs, { ...DEFAULT_PROFILE, taxYear: 2569 }, today);

  it("ช่วงภาษี low ≤ mid ≤ high", () => {
    expect(est.low.tax).toBeLessThanOrEqual(est.mid.tax);
    expect(est.mid.tax).toBeLessThanOrEqual(est.high.tax);
  });

  it("เงินจากครอบครัวไม่ถูกนับเป็นรายได้ภาษี", () => {
    const m = monthSummary(txs, est, "2026-06");
    expect(m.taxableIn).toBe(30_000);
    expect(m.nonTaxableIn).toBe(3_000);
    expect(m.cashIn).toBe(33_000);
  });

  it("เงินที่ใช้ได้จริง = เงินเข้า − จ่าย − กันภาษี", () => {
    const m = monthSummary(txs, est, "2026-06");
    expect(m.usable).toBe(m.cashIn - m.expense - m.reserve);
  });

  it("รายการที่ยังไม่แน่ใจถูกกันเผื่อ (ค่าสูง ≥ ค่าต่ำ)", () => {
    const withUnknown: Tx[] = [...txs, { id: "4", kind: "income", amount: 200_000, category: "x", date: "2026-06-20", incomeType: "unknown" }];
    const e2 = estimateYear(withUnknown, { ...DEFAULT_PROFILE, taxYear: 2569 }, today);
    expect(e2.high.tax).toBeGreaterThan(e2.low.tax);
    expect(e2.unknownCount).toBe(1);
  });
});

describe("ลดหย่อนเพิ่มเติม (extras)", () => {
  const ex = (extras: { kind: any; amount: number }[]) => calculateTax({ ...base, salary: 1_000_000, deductions: { ...none, extras } }, 2568);
  it("ประกันสุขภาพตนเองติดเพดาน 25,000", () => {
    const r = ex([{ kind: "healthSelf", amount: 40_000 }]);
    expect(r.extraLines[0].allowed).toBe(25_000);
    expect(r.extraLines[0].limited).toBe(true);
  });
  it("กลุ่มเกษียณ (RMF+กอช.) รวมไม่เกิน 500,000", () => {
    const r = ex([{ kind: "rmf", amount: 300_000 }, { kind: "pension", amount: 200_000 }, { kind: "nsf", amount: 30_000 }]);
    expect(r.extraLines.reduce((a, l) => a + l.allowed, 0)).toBeLessThanOrEqual(500_000);
  });
  it("บริจาค 2 เท่านับสองเท่าแต่ไม่เกิน 10% ของเงินได้หลังหัก", () => {
    const small = ex([{ kind: "donation2x", amount: 10_000 }]);
    expect(small.extraLines[0].allowed).toBe(20_000);
    const big = ex([{ kind: "donation", amount: 900_000 }]);
    const base0 = ex([]);
    expect(big.extraLines[0].allowed).toBeLessThanOrEqual(Math.round(base0.netIncome * 0.1));
  });
  it("ไม่ใส่ extras ผลเท่าเดิม", () => {
    expect(ex([]).deductionsTotal).toBe(60_000);
  });
});

describe("เงินได้ 40(3), 40(6), 40(7)", () => {
  const t = (p: Partial<TaxInput>) => calculateTax({ ...base, ...p }, 2568);
  it("40(3) ลิขสิทธิ์ เหมา 50% ไม่เกิน 100,000", () => {
    expect(t({ royalty: 150_000 }).expenseDeduction).toBe(75_000);
    expect(t({ royalty: 400_000 }).expenseDeduction).toBe(100_000);
  });
  it("40(6) แพทย์ 60% / วิชาชีพอื่น 30%", () => {
    expect(t({ profMed: 200_000 }).expenseDeduction).toBe(120_000);
    expect(t({ profOther: 200_000 }).expenseDeduction).toBe(60_000);
  });
  it("40(7) รับเหมาก่อสร้าง 60% และรวมในเงินได้พึงประเมิน", () => {
    const r = t({ contract: 500_000 });
    expect(r.expenseDeduction).toBe(300_000);
    expect(r.assessable).toBe(500_000);
    expect(r.netIncome).toBe(140_000);
    expect(r.tax).toBe(0);
  });
});

describe("ค่าเช่าตามชนิดทรัพย์สิน และลดหย่อนใหม่", () => {
  it("ค่าเช่าที่ดินเกษตรเหมา 20%, ยานพาหนะ 30%, ทรัพย์สินอื่น 10%", () => {
    const t = (rentRate: number) => calculateTax({ ...base, rent: 100_000, rentRate }, 2568).expenseDeduction;
    expect(t(0.2)).toBe(20_000);
    expect(t(0.3)).toBe(30_000);
    expect(t(0.1)).toBe(10_000);
  });
  it("ประกันชีวิตคู่สมรสไม่เกิน 10,000 และค่าฝากครรภ์ไม่เกิน 60,000", () => {
    const r = calculateTax({ ...base, salary: 1_000_000, deductions: { ...none, extras: [{ kind: "lifeSpouse", amount: 30_000 }, { kind: "pregnancy", amount: 80_000 }] } }, 2568);
    expect(r.extraLines.find((l) => l.kind === "lifeSpouse")?.allowed).toBe(10_000);
    expect(r.extraLines.find((l) => l.kind === "pregnancy")?.allowed).toBe(60_000);
  });
});