import { describe, expect, it } from "vitest";
import { parseWithRules, sanitizeAi } from "../parse";

describe("parseWithRules", () => {
  it("ค่าใช้จ่ายทั่วไป", () => {
    const p = parseWithRules("ค่ากาแฟ 80");
    expect(p).toMatchObject({ kind: "expense", amount: 80, category: "อาหาร", confidence: "high" });
  });

  it("ค่าจ้างงานอิสระ", () => {
    const p = parseWithRules("ได้ค่าจ้างออกแบบโลโก้ 5,000 จากลูกค้า");
    expect(p).toMatchObject({ kind: "income", amount: 5000, incomeType: "freelance", confidence: "high" });
  });

  it("เงินจากแม่ไม่นับเป็นรายได้", () => {
    const p = parseWithRules("แม่โอนมา 3000");
    expect(p).toMatchObject({ kind: "income", amount: 3000, incomeType: "family" });
  });

  it("ครอบครัวโอนเป็นค่าจ้าง ต้องถามผู้ใช้ก่อน", () => {
    const p = parseWithRules("พี่โอนค่าจ้างทำโปสเตอร์ 2000");
    expect(p.incomeType).toBe("unknown");
    expect(p.confidence).toBe("low");
  });

  it("เพื่อนโอนคืนค่าหาร", () => {
    expect(parseWithRules("เพื่อนโอนคืนค่าหารข้าว 250").incomeType).toBe("friend_repay");
  });

  it("หน่วย k และ หัก ณ ที่จ่าย", () => {
    const p = parseWithRules("ลูกค้าจ่ายค่างาน 10k หัก 3%");
    expect(p.amount).toBe(10000);
    expect(p.withheld).toBe(300);
  });

  it("เลขไทย", () => {
    expect(parseWithRules("ค่าข้าว ๑๒๐").amount).toBe(120);
  });

  it("ไม่รู้ประเภท → low confidence", () => {
    const p = parseWithRules("ได้เงิน 1000");
    expect(p.kind).toBe("income");
    expect(p.confidence).toBe("low");
  });
});

describe("sanitizeAi", () => {
  it("ปฏิเสธผลที่รูปแบบผิด", () => {
    expect(sanitizeAi({ kind: "x", amount: 10 }, "t")).toBeNull();
    expect(sanitizeAi({ kind: "income", amount: -5 }, "t")).toBeNull();
  });
  it("รายรับที่ไม่ระบุประเภทเป็น unknown / low", () => {
    const p = sanitizeAi({ kind: "income", amount: 100, incomeType: "weird" }, "t")!;
    expect(p.incomeType).toBe("unknown");
    expect(p.confidence).toBe("low");
  });
});
