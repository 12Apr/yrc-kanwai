import { describe, expect, it } from "vitest";
import { applyLearned, learnFrom, stemOf, parseMany, splitEntries, parseWithRules, sanitizeAi } from "../parse";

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

  it("พี่โอนค่าจ้างทำโปสเตอร์ = ค่าจ้างฟรีแลนซ์ (มั่นใจ ไม่ต้องถาม)", () => {
    const p = parseWithRules("พี่โอนค่าจ้างทำโปสเตอร์ 5000");
    expect(p.incomeType).toBe("freelance");
    expect(p.confidence).toBe("high");
  });

  it("ญาติใกล้ชิดโอนเป็นค่าจ้าง ยังต้องถามผู้ใช้ก่อน", () => {
    const p = parseWithRules("แม่โอนค่าจ้างทำโปสเตอร์ 2000");
    expect(p.incomeType).toBe("unknown");
    expect(p.confidence).toBe("low");
  });

  it("พี่โอนมาเฉยๆ ไม่ระบุงาน = เงินครอบครัว", () => {
    expect(parseWithRules("พี่โอนมา 1000").incomeType).toBe("family");
  });

  it("เพื่อนโอนคืนค่าหาร", () => {
    expect(parseWithRules("เพื่อนโอนคืนค่าหารข้าว 250").incomeType).toBe("friend_repay");
  });

  it("หน่วย k และ หัก ณ ที่จ่าย", () => {
    const p = parseWithRules("ลูกค้าจ่ายค่างาน 10k หัก 3%");
    expect(p.amount).toBe(10000);
    expect(p.withheld).toBe(300);
  });

  it("ขายของได้ = รายรับขายของ", () => {
    expect(parseWithRules("ขายของได้ 1,200 บาท")).toMatchObject({ kind: "income", amount: 1200, incomeType: "selling" });
  });

  it("ค่าจ้างช่วง (จ่ายให้คนอื่น) = ต้นทุนงาน ไม่ใช่รายรับ", () => {
    expect(parseWithRules("ค่าจ้างช่วงตัดต่อ 2000")).toMatchObject({ kind: "expense", amount: 2000, category: "ต้นทุนงาน" });
  });

  it("โอนให้เพื่อน = รายจ่าย", () => {
    expect(parseWithRules("โอนให้เพื่อน 500")).toMatchObject({ kind: "expense", amount: 500 });
  });

  it("ลูกค้าจ่ายค่าจ้าง ยังเป็นรายรับ", () => {
    expect(parseWithRules("ลูกค้าจ่ายค่างาน 10000").kind).toBe("income");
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
  it("คนอื่นโอนให้เรา (แม่โอนให้) ไม่ใช่รายจ่าย และไม่นับเป็นรายได้ภาษี", () => {
    const p = parseWithRules("แม่โอนให้ 3000");
    expect(p.kind).toBe("income");
    expect(p.incomeType).not.toBe("freelance");
  });
  it("รับงาน ... = รายรับงานอิสระ", () => {
    const p = parseWithRules("รับงานถ่ายรูป 5k");
    expect(p.kind).toBe("income");
    expect(p.amount).toBe(5000);
  });
});

describe("หลายรายการในบรรทัดเดียว", () => {
  it("แม่โอนค่านวด 500 พี่ให้ค่าข้าว 100 → 2 รายการ เป็นเงินครอบครัวทั้งคู่", () => {
    const r = parseMany("แม่โอนค่านวด 500 พี่ให้ค่าข้าว 100");
    expect(r).toHaveLength(2);
    expect(r.map((x) => [x.kind, x.amount, x.incomeType])).toEqual([
      ["income", 500, "family"],
      ["income", 100, "family"],
    ]);
  });
  it("รายรับ+รายจ่ายปนกัน", () => {
    const r = parseMany("กาแฟ 80 ได้ค่าออกแบบ 5000 หัก 3% ข้าวเที่ยง 60");
    expect(r.map((x) => [x.kind, x.amount])).toEqual([["expense", 80], ["income", 5000], ["expense", 60]]);
    expect(r[1].withheld).toBe(150);
    expect(r[1].incomeType).toBe("freelance");
  });
  it("ไม่แยกผิด: จำนวน/หน่วย และคำอธิบายท้ายประโยค", () => {
    expect(splitEntries("ชานม 2 แก้ว 120")).toHaveLength(1);
    expect(splitEntries("ได้ค่าจ้างออกแบบ 5,000 จากลูกค้า")).toHaveLength(1);
    expect(splitEntries("กาแฟ 80")).toEqual(["กาแฟ 80"]);
  });
  it("คั่นด้วยขึ้นบรรทัดใหม่หรือจุลภาค", () => {
    expect(splitEntries("กาแฟ 80, ข้าว 60\nน้ำมัน 500")).toHaveLength(3);
  });
  it("โอที = รายได้เงินเดือน ไม่ใช่รายจ่าย", () => {
    const r = parseMany("แม่โอนค่าข้าว 200 โอที 2000");
    expect(r.map((x) => [x.kind, x.amount, x.incomeType])).toEqual([["income", 200, "family"], ["income", 2000, "salary"]]);
    expect(parseWithRules("OT 1500").incomeType).toBe("salary");
    expect(parseWithRules("hotel 1500").kind).toBe("expense");
  });
});

describe("เรียนรู้จากที่ผู้ใช้แก้", () => {
  it("stemOf ตัดตัวเลข หน่วย หัก% ออก", () => {
    expect(stemOf("ไอศกรีมวานิลลา 55 บาท")).toBe("ไอศกรีมวานิลลา");
    expect(stemOf("สอนพิเศษ 5,000 หัก 3%")).toBe("สอนพิเศษ");
  });
  it("แก้หมวดครั้งเดียว ครั้งหน้าจำได้ทั้งรายจ่ายและรายรับ", () => {
    const p = parseWithRules("ซื้อซองลูกกวาดยี่ห้อแปลก 40");
    expect(p.category).toBe("อื่น ๆ");
    const hit = learnFrom(p, { kind: "expense", category: "อาหาร" }, p.note)!;
    expect(hit[1]).toBe("expense:อาหาร");
    const again = applyLearned(parseWithRules("ซองลูกกวาดยี่ห้อแปลก 90"), { [hit[0].replace("ซื้อ", "")]: hit[1] });
    expect(again.category).toBe("อาหาร");
    expect(again.source).toBe("learned");
    const q = parseWithRules("โปรเจกต์พิเศษของพี่เอก 3000");
    const h2 = learnFrom(q, { kind: "income", category: "", incomeType: "selling" }, q.note);
    expect(h2?.[1]).toBe("income:selling");
  });
  it("ไม่จำถ้าผู้ใช้ไม่ได้แก้", () => {
    const p = parseWithRules("กาแฟ 80");
    expect(learnFrom(p, { kind: "expense", category: "อาหาร" }, p.note)).toBeNull();
  });
  it("ไม่แยกผิดเมื่อมี k บาท หัก%", () => {
    expect(splitEntries("ค่าออกแบบ 25k บาท หัก 3%, ข้าว 60")).toHaveLength(2);
  });
  it("ตัวคั่น + / ; ไม่ทำให้รายการถัดไปกลายเป็นรายรับ", () => {
    for (const sep of [" + ", " / ", "; ", ", ", " "]) {
      const r = parseMany(`กาแฟ 80${sep}ข้าวมันไก่ 60`);
      expect(r.map((x) => [x.kind, x.amount])).toEqual([["expense", 80], ["expense", 60]]);
    }
    expect(parseWithRules("+500 ค่าออกแบบ").kind).toBe("income");
  });
  it("พี่สาว/อา โอนให้ = เงินครอบครัว, รับจ้างตัดต่อ = ฟรีแลนซ์", () => {
    expect(parseWithRules("พี่สาวโอนค่าขนม 300").incomeType).toBe("family");
    expect(parseWithRules("อาให้ค่าน้ำมัน 500").incomeType).toBe("family");
    expect(parseWithRules("รับจ้างตัดต่อวิดีโอ 2000").incomeType).toBe("freelance");
  });
  it("ตัวเลขนำหน้า + หัก% ไม่แตกเป็น 2 รายการ", () => {
    expect(splitEntries("22500 บาท ค่าวาดภาพประกอบ หัก 5%")).toHaveLength(1);
  });
});