import { getRules, type ExtraKind, type TaxRules } from "./config";

/** ฟังก์ชันล้วน (pure): ไม่แตะฐานข้อมูล ไม่ใช้ AI ทดสอบด้วยเทสต์ได้ */

export type DeductionInput = {
  married: boolean;
  spouseNoIncome: boolean;
  children: number; // บุตร 30,000/คน
  childrenNew?: number; // บุตรคนที่ 2+ เกิดตั้งแต่ปี 2561 60,000/คน
  parents: number;
  disabledCare: number;
  socialSecurity: number;
  lifeInsurance: number;
  other: number;
  extras?: { kind: ExtraKind; amount: number }[];
};

export type ExtraLine = { kind: ExtraKind; label: string; entered: number; allowed: number; limited: boolean };

export type TaxInput = {
  salary: number; // 40(1)
  freelance: number; // 40(2)
  selling: number; // 40(8)
  interest: number; // 40(4)
  rent: number; // 40(5)
  rentRate?: number; // อัตราเหมาค่าเช่าตามชนิดทรัพย์สิน (ไม่ระบุ = ค่าเริ่มต้นใน config)
  royalty?: number; // 40(3) ลิขสิทธิ์/สิทธิ
  profMed?: number; // 40(6) ประกอบโรคศิลปะ
  profOther?: number; // 40(6) วิชาชีพอิสระอื่น
  contract?: number; // 40(7) รับเหมาก่อสร้าง
  sellingMode: "flat" | "actual";
  sellingActualExpense?: number;
  deductions: DeductionInput;
  withheld: number;
};

export type BracketLine = { from: number; to: number; rate: number; taxed: number; tax: number };

export type TaxResult = {
  assessable: number;
  expenseDeduction: number;
  deductionsTotal: number;
  netIncome: number;
  taxByBrackets: number;
  tax: number;
  minimumTaxApplied: boolean;
  extraLines: ExtraLine[];
  withheld: number;
  payable: number;
  effectiveRate: number; // tax / assessable
  breakdown: BracketLine[];
};

export function progressiveTax(net: number, rules: TaxRules): { tax: number; lines: BracketLine[] } {
  let prev = 0;
  let tax = 0;
  const lines: BracketLine[] = [];
  for (const b of rules.brackets) {
    if (net <= prev) break;
    const taxed = Math.min(net, b.upTo) - prev;
    const t = taxed * b.rate;
    tax += t;
    lines.push({ from: prev, to: b.upTo, rate: b.rate, taxed, tax: t });
    prev = b.upTo;
  }
  return { tax, lines };
}

/** ลดหย่อนที่ผู้ใช้เพิ่มเอง: คิดตามเพดานรายประเภท กลุ่มเกษียณรวมกัน และบริจาคไม่เกิน % ของเงินได้หลังหักอื่น */
export function applyExtras(
  extras: { kind: ExtraKind; amount: number }[] | undefined,
  r: TaxRules,
  ctx: { incomeBase: number; salary: number; baseBeforeDonation: number; lifeAllowed?: number },
): { total: number; nonDonation: number; lines: ExtraLine[] } {
  const sums = new Map<ExtraKind, number>();
  for (const e of extras ?? []) {
    if (!r.extras[e.kind]) continue;
    sums.set(e.kind, (sums.get(e.kind) ?? 0) + Math.max(0, e.amount || 0));
  }
  const lines: ExtraLine[] = [];
  let retire = 0;
  let nonDonation = 0;
  let donationRaw = 0;
  const donationKinds: ExtraKind[] = [];

  for (const [kind, entered] of sums) {
    const rule = r.extras[kind];
    if (rule.donation) {
      donationRaw += entered * rule.donation;
      donationKinds.push(kind);
      continue;
    }
    const base = kind === "pvd" ? ctx.salary : ctx.incomeBase;
    let allowed = entered;
    if (rule.cap !== undefined) allowed = Math.min(allowed, rule.cap);
    // ประกันชีวิต + ประกันสุขภาพตนเอง รวมกันไม่เกิน 100,000
    if (kind === "healthSelf") allowed = Math.min(allowed, Math.max(0, r.deductions.lifeInsuranceCap - (ctx.lifeAllowed ?? 0)));
    if (rule.pctOfIncome !== undefined) allowed = Math.min(allowed, base * rule.pctOfIncome);
    if (rule.group === "retire") {
      const room = Math.max(0, r.retireGroupCap - retire);
      allowed = Math.min(allowed, room);
      retire += allowed;
    }
    allowed = Math.max(0, Math.round(allowed));
    nonDonation += allowed;
    lines.push({ kind, label: rule.label, entered, allowed, limited: allowed < entered });
  }

  let donationAllowed = 0;
  if (donationKinds.length) {
    const room = Math.max(0, (ctx.baseBeforeDonation - nonDonation) * r.donationPctCap);
    donationAllowed = Math.round(Math.min(donationRaw, room));
    for (const kind of donationKinds) {
      const entered = sums.get(kind) ?? 0;
      const mult = r.extras[kind].donation ?? 1;
      const share = donationRaw > 0 ? (entered * mult) / donationRaw : 0;
      const allowed = Math.round(donationAllowed * share);
      lines.push({ kind, label: r.extras[kind].label, entered, allowed, limited: allowed < entered * mult });
    }
  }
  return { total: nonDonation + donationAllowed, nonDonation, lines };
}

export function calculateTax(input: TaxInput, taxYear: number): TaxResult {
  const r = getRules(taxYear);
  const pos = (n: number) => Math.max(0, n || 0);

  const salary = pos(input.salary);
  const freelance = pos(input.freelance);
  const selling = pos(input.selling);
  const interest = pos(input.interest);
  const rent = pos(input.rent);

  const royalty = pos(input.royalty ?? 0);
  const profMed = pos(input.profMed ?? 0);
  const profOther = pos(input.profOther ?? 0);
  const contract = pos(input.contract ?? 0);

  const assessable = salary + freelance + selling + interest + rent + royalty + profMed + profOther + contract;

  // ค่าใช้จ่าย
  const wageGross = salary + freelance;
  const wageExpense = Math.min(wageGross * r.wageExpense.rate, r.wageExpense.cap);
  const sellingExpense =
    input.sellingMode === "actual"
      ? Math.min(pos(input.sellingActualExpense ?? 0), selling)
      : selling * r.sellingFlatRate;
  const rentExpense = rent * (input.rentRate ?? r.rentFlatRate);
  const royaltyExpense = Math.min(royalty * r.royaltyExpense.rate, r.royaltyExpense.cap);
  const profExpense = profMed * r.profMedRate + profOther * r.profOtherRate;
  const contractExpense = contract * r.contractRate;
  const expenseDeduction = wageExpense + sellingExpense + rentExpense + royaltyExpense + profExpense + contractExpense;

  // ลดหย่อน
  const d = input.deductions;
  const dd = r.deductions;
  const baseDeductions =
    dd.personal +
    (d.married && d.spouseNoIncome ? dd.spouse : 0) +
    pos(d.children) * dd.child +
    pos(d.childrenNew ?? 0) * dd.childNew +
    Math.min(pos(d.parents), dd.maxParents) * dd.parent +
    pos(d.disabledCare) * dd.disabled +
    Math.min(pos(d.socialSecurity), dd.socialSecurityCap) +
    Math.min(pos(d.lifeInsurance), dd.lifeInsuranceCap) +
    pos(d.other);
  const ex = applyExtras(d.extras, r, {
    incomeBase: assessable,
    salary,
    lifeAllowed: Math.min(pos(d.lifeInsurance), dd.lifeInsuranceCap),
    baseBeforeDonation: Math.max(0, assessable - expenseDeduction - baseDeductions),
  });
  const deductionsTotal = baseDeductions + ex.total;

  const netIncome = Math.max(0, assessable - expenseDeduction - deductionsTotal);
  const { tax: taxByBrackets, lines } = progressiveTax(netIncome, r);

  // ภาษีขั้นต่ำ (ตั้งค่าเปิด/ปิดได้ใน config ต้องตรวจกฎก่อนใช้จริง)
  let tax = taxByBrackets;
  let minimumTaxApplied = false;
  const amt = r.alternativeMinimumTax;
  const income4to8 = freelance + selling + interest + rent + royalty + profMed + profOther + contract;
  if (amt.enabled && income4to8 >= amt.threshold) {
    const minTax = income4to8 * amt.rate;
    // ภาษีขั้นต่ำไม่เกิน 5,000 ได้รับยกเว้น (ผลคือมีผลเมื่อเงินได้ 40(2)-(8) เกิน 1,000,000)
    if (minTax > amt.exemptUpTo && taxByBrackets < minTax) {
      tax = minTax;
      minimumTaxApplied = true;
    }
  }

  tax = Math.round(tax);
  const withheld = pos(input.withheld);
  return {
    assessable,
    expenseDeduction,
    deductionsTotal,
    netIncome,
    taxByBrackets: Math.round(taxByBrackets),
    tax,
    minimumTaxApplied,
    extraLines: ex.lines,
    withheld,
    payable: Math.max(0, tax - withheld),
    effectiveRate: assessable > 0 ? tax / assessable : 0,
    breakdown: lines,
  };
}