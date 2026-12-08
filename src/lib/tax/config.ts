/**
 * กฎภาษีเก็บเป็นข้อมูลต่อปีภาษี (พ.ศ.) ไม่ฝังในโค้ดคำนวณ
 * verified:false = ยังไม่ได้ตรวจกับประกาศกรมสรรพากรปีนั้น ต้องตรวจก่อนใช้งานจริง
 */
export type ExtraKind =
  | "healthSelf" | "healthParents" | "pension" | "pvd" | "rmf" | "nsf" | "thaiesg" | "thaiesgx"
  | "homeLoan" | "socialEnterprise" | "donation" | "donation2x" | "lifeSpouse" | "pregnancy" | "custom";

export type RentKind = "building" | "farmland" | "land" | "vehicle" | "other";

export type ExtraRule = {
  label: string;
  hint: string;
  cap?: number; // เพดานเป็นบาท
  pctOfIncome?: number; // เพดานเป็น % ของเงินได้ (ใช้ค่าที่น้อยกว่าระหว่าง cap กับ %)
  group?: "retire"; // กลุ่มที่มีเพดานรวมร่วมกัน
  donation?: 1 | 2; // บริจาค: คูณ 1 หรือ 2 เท่า แต่รวมกันไม่เกิน 10% ของเงินได้หลังหักค่าใช้จ่ายและลดหย่อนอื่น
};

export type TaxRules = {
  verified: boolean;
  note: string;
  brackets: { upTo: number; rate: number }[];
  wageExpense: { rate: number; cap: number }; // 40(1)+40(2)
  sellingFlatRate: number; // 40(8) แบบเหมา (ตัวอย่าง: ปรับตามประเภทกิจการจริง)
  rentFlatRate: number; // 40(5) ค่าเริ่มต้นเมื่อไม่ระบุชนิดทรัพย์สิน
  rentRates: Record<RentKind, { label: string; rate: number }>; // 40(5) เหมาตามชนิดทรัพย์สิน (rd.go.th/556.html)
  royaltyExpense: { rate: number; cap: number }; // 40(3) ลิขสิทธิ์ เหมา 50% ไม่เกิน 100,000
  profMedRate: number; // 40(6) ประกอบโรคศิลปะ เหมา 60%
  profOtherRate: number; // 40(6) วิชาชีพอื่น (กฎหมาย วิศวกร สถาปนิก บัญชี ประณีตศิลป์) เหมา 30%
  contractRate: number; // 40(7) รับเหมาก่อสร้าง เหมา 60%
  deductions: {
    personal: number;
    spouse: number;
    child: number;
    childNew: number; // บุตรคนที่ 2 ขึ้นไปที่เกิดตั้งแต่ปี 2561
    parent: number;
    maxParents: number;
    disabled: number;
    socialSecurityCap: number;
    lifeInsuranceCap: number;
  };
  alternativeMinimumTax: { enabled: boolean; rate: number; threshold: number; exemptUpTo: number };
  extras: Record<ExtraKind, ExtraRule>;
  retireGroupCap: number;
  donationPctCap: number;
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
  rentRates: {
    building: { label: "บ้าน โรงเรือน สิ่งปลูกสร้าง แพ", rate: 0.3 },
    farmland: { label: "ที่ดินที่ใช้ในการเกษตร", rate: 0.2 },
    land: { label: "ที่ดินที่ไม่ได้ใช้ในการเกษตร", rate: 0.15 },
    vehicle: { label: "ยานพาหนะ", rate: 0.3 },
    other: { label: "ทรัพย์สินอื่น", rate: 0.1 },
  },
  royaltyExpense: { rate: 0.5, cap: 100_000 },
  profMedRate: 0.6,
  profOtherRate: 0.3,
  contractRate: 0.6,
  deductions: {
    personal: 60_000,
    spouse: 60_000,
    child: 30_000,
    childNew: 60_000,
    parent: 30_000,
    maxParents: 4,
    disabled: 60_000,
    socialSecurityCap: 9_000,
    lifeInsuranceCap: 100_000,
  },
  // ปิดไว้ก่อน: ยังไม่ได้ตรวจเงื่อนไขกับกรมสรรพากร เปิดคืนเมื่อยืนยันกฎและเพิ่มเทสต์จากตัวอย่างทางการแล้ว
  alternativeMinimumTax: { enabled: true, rate: 0.005, threshold: 120_000, exemptUpTo: 5_000 },
  // ค่าตัวอย่างจากคู่มือสรุปสิทธิลดหย่อน ต้องตรวจกับประกาศกรมสรรพากรปีนั้นก่อนใช้จริง
  retireGroupCap: 500_000,
  donationPctCap: 0.1,
  extras: {
    healthSelf: { label: "เบี้ยประกันสุขภาพตนเอง", hint: "ไม่เกิน 25,000", cap: 25_000 },
    healthParents: { label: "เบี้ยประกันสุขภาพบิดามารดา", hint: "ไม่เกิน 15,000", cap: 15_000 },
    pension: { label: "ประกันชีวิตแบบบำนาญ", hint: "15% ของเงินได้ ไม่เกิน 200,000", cap: 200_000, pctOfIncome: 0.15, group: "retire" },
    pvd: { label: "กองทุนสำรองเลี้ยงชีพ / กบข.", hint: "15% ของเงินเดือน ไม่เกิน 500,000", cap: 500_000, pctOfIncome: 0.15, group: "retire" },
    rmf: { label: "กองทุน RMF", hint: "30% ของเงินได้ ไม่เกิน 500,000", cap: 500_000, pctOfIncome: 0.3, group: "retire" },
    nsf: { label: "กองทุนการออมแห่งชาติ (กอช.)", hint: "ไม่เกิน 30,000", cap: 30_000, group: "retire" },
    thaiesg: { label: "กองทุน Thai ESG", hint: "30% ของเงินได้ ไม่เกิน 300,000", cap: 300_000, pctOfIncome: 0.3 },
    thaiesgx: { label: "Thai ESGX (สับเปลี่ยนจาก LTF)", hint: "ไม่เกิน 50,000", cap: 50_000 },
    homeLoan: { label: "ดอกเบี้ยเงินกู้ซื้อที่อยู่อาศัย", hint: "ไม่เกิน 100,000", cap: 100_000 },
    socialEnterprise: { label: "เงินลงทุนวิสาหกิจเพื่อสังคม", hint: "ไม่เกิน 100,000", cap: 100_000 },
    donation: { label: "เงินบริจาคทั่วไป", hint: "นับ 1 เท่า รวมไม่เกิน 10% ของเงินได้หลังหักค่าใช้จ่ายและลดหย่อน", donation: 1 },
    donation2x: { label: "บริจาคการศึกษา/กีฬา/พัฒนาสังคม (e-Donation)", hint: "นับ 2 เท่า รวมไม่เกิน 10% เช่นกัน", donation: 2 },
    lifeSpouse: { label: "เบี้ยประกันชีวิตคู่สมรส (คู่สมรสไม่มีเงินได้)", hint: "ไม่เกิน 10,000", cap: 10_000 },
    pregnancy: { label: "ค่าฝากครรภ์และคลอดบุตร", hint: "ไม่เกิน 60,000 ต่อครรภ์ (ตรวจเงื่อนไขที่ rd.go.th)", cap: 60_000 },
    custom: { label: "ลดหย่อนอื่น ๆ (ไม่จำกัดเพดาน)", hint: "แอปไม่ตรวจเพดานให้ ตรวจเอง" },
  },
};

export const TAX_YEARS: Record<number, TaxRules> = {
  2568: BASE,
  2569: {
    ...BASE,
    note: "ปี 2569 (ยื่นต้นปี 2570): เพดานลดหย่อนประกันสังคมปรับเป็น 10,500 บาท ตามเพดานค่าจ้าง ม.33 ที่ 17,500 บาท/เดือน (ตรวจแล้ว) ค่าอื่นยังใช้ชุดเดียวกับ 2568 ต้องตรวจประกาศใหม่",
    deductions: { ...BASE.deductions, socialSecurityCap: 10_500 },
  },
};

export function getRules(taxYear: number): TaxRules {
  return TAX_YEARS[taxYear] ?? TAX_YEARS[Math.max(...Object.keys(TAX_YEARS).map(Number))];
}