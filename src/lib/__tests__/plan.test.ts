import { describe, expect, it } from "vitest";
import { buildPiles, monthlyOf, parsePlan, sanitizePlanItems, totalMonthly } from "../plan";

const id = (() => { let n = 0; return () => `p${n++}`; })();

describe("plan", () => {
  it("อ่านรายวัน/เดือนและจัดหมวด", () => {
    const it = parsePlan("ค่าห้อง 6000 ข้าววันละ 150 เน็ต 600 ค่ารถวันละ 60");
    expect(it.map((x) => [x.group, x.per, x.amount])).toEqual([
      ["ที่อยู่อาศัย", "month", 6000],
      ["อาหาร", "day", 150],
      ["สาธารณูปโภคและเน็ต", "month", 600],
      ["เดินทาง", "day", 60],
    ]);
    expect(totalMonthly(it)).toBe(6000 + 4500 + 600 + 1800);
  });
  it("รองรับ k/พัน, /วัน, ต่อสัปดาห์, ต่อปี", () => {
    const it = parsePlan("ค่าเช่า 5k, กาแฟ 80/วัน, ตลาด 500 ต่อสัปดาห์, ประกัน 12000 ต่อปี");
    expect(it.map((x) => [x.amount, x.per])).toEqual([[5000, "month"], [80, "day"], [500, "week"], [12000, "year"]]);
    expect(monthlyOf(it[2])).toBe(2167);
    expect(monthlyOf(it[3])).toBe(1000);
  });
  it("รวมเป็นกองตามหมวด และกองชื่อซ้ำถูกทับ", () => {
    const items = parsePlan("ข้าวเช้า 50 วันละ ข้าวเย็น วันละ 100 ค่าห้อง 5000");
    const piles = buildPiles(items, [{ id: "x", name: "อาหาร", mode: "percent", value: 10 }, { id: "y", name: "เงินฉุกเฉิน", mode: "percent", value: 5 }], id);
    expect(piles.find((p) => p.name === "อาหาร")?.value).toBe(items.filter((i) => i.group === "อาหาร").reduce((a, i) => a + monthlyOf(i), 0));
    expect(piles.find((p) => p.name === "อาหาร")?.mode).toBe("amount");
    expect(piles.some((p) => p.name === "เงินฉุกเฉิน")).toBe(true);
    expect(piles.filter((p) => p.name === "อาหาร")).toHaveLength(1);
  });
  it("ข้อความไม่มีตัวเลข → ไม่มีรายการ", () => {
    expect(parsePlan("ไม่มีค่าใช้จ่าย")).toEqual([]);
  });
  it("ตรวจผล AI: ปฏิเสธรูปแบบผิด/จำนวนผิด", () => {
    expect(sanitizePlanItems([{ name: "ข้าว", amount: 150, per: "day", group: "อาหาร" }])).toEqual([{ name: "ข้าว", group: "อาหาร", amount: 150, per: "day" }]);
    expect(sanitizePlanItems([{ name: "ข้าว", amount: -5 }])).toBeNull();
    expect(sanitizePlanItems([{ name: "x", amount: 10, group: "มั่ว" }])?.[0].group).toBe("อื่น ๆ");
    expect(sanitizePlanItems("x")).toBeNull();
  });
});