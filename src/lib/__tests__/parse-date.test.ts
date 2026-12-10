import { describe, expect, it } from "vitest";
import { parseMany } from "../parse";

const T = "2026-12-10";

describe("parse date", () => {
  it("เมื่อวาน applies to all entries", () => {
    const r = parseMany("เมื่อวานกินข้าวมันไก่ 60 กาแฟ 45 แล้วเติมน้ำมัน 500", T);
    expect(r.map((x) => x.amount)).toEqual([60, 45, 500]);
    expect(r.every((x) => x.date === "2026-12-09")).toBe(true);
  });
  it("วันนี้ and N วันก่อน", () => {
    expect(parseMany("กาแฟ 50 วันนี้", T)[0].date).toBe("2026-12-10");
    const r = parseMany("3 วันก่อนซื้อรองเท้า 900", T);
    expect(r[0].date).toBe("2026-12-07");
    expect(r[0].amount).toBe(900);
  });
  it("วันที่ D and D/M", () => {
    const a = parseMany("วันที่ 5 ค่าไฟ 800", T);
    expect(a[0].date).toBe("2026-12-05");
    expect(a[0].amount).toBe(800);
    expect(parseMany("วันที่ 20 ค่าไฟ 800", T)[0].date).toBe("2026-11-20");
    expect(parseMany("3/12 กินข้าว 70", T)[0].date).toBe("2026-12-03");
    expect(parseMany("กินข้าว 70 เมื่อ 3/12/2569", T)[0].date).toBe("2026-12-03");
  });
  it("multiple dates split", () => {
    const r = parseMany("เมื่อวานกินข้าว 60 วันนี้กาแฟ 45", T);
    expect(r.map((x) => [x.amount, x.date])).toEqual([[60, "2026-12-09"], [45, "2026-12-10"]]);
  });
  it("no date leaves undefined", () => {
    expect(parseMany("กินข้าว 60", T)[0].date).toBeUndefined();
  });
});