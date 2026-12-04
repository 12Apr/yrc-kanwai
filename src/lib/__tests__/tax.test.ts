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
    // 600,000 − ค่าใช้จ่าย 100,000 − (60,000 + 9,000) = 431,000 → 7,500 + 13,100
    expect(r.netIncome).toBe(431_000);
    expect(r.tax).toBe(20_600);
  });

  it("ฟรีแลนซ์ 360,000/ปี", () => {
    const r = calculateTax({ ...base, freelance: 360_000 }, 2568);
    expect(r.netIncome).toBe(200_000); // 360k − 100k − 60k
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

describe("estimateYear + monthSummary", () => {
  const today = new Date(2026, 5, 30); // 30 มิ.ย. 2026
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
