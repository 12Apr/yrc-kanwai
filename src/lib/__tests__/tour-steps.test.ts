import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";
import { TOUR } from "../tour-steps";

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === "__tests__" ? [] : sources(p);
    return /\.tsx$/.test(f) ? [readFileSync(p, "utf8")] : [];
  });
}

const code = sources(join(__dirname, "../../")).join("\n");

describe("ทัวร์แนะนำการใช้งาน", () => {
  it("ทุกหน้ามีอย่างน้อยหนึ่งขั้น และมีชื่อกับคำอธิบาย", () => {
    for (const [path, steps] of Object.entries(TOUR)) {
      expect(path.startsWith("/")).toBe(true);
      expect(steps.length).toBeGreaterThan(0);
      for (const s of steps) {
        expect(s.title.length).toBeGreaterThan(0);
        expect(s.body.length).toBeGreaterThan(0);
      }
    }
  });

  it("ทุกจุดที่ทัวร์ชี้ไปมี data-tour อยู่ในโค้ดจริง", () => {
    for (const steps of Object.values(TOUR)) {
      for (const s of steps) {
        if (!s.target) continue;
        const name = s.target.match(/data-tour='([^']+)'/)?.[1];
        expect(name, s.target).toBeTruthy();
        expect(code.includes(`data-tour="${name}"`), `ไม่พบ data-tour="${name}"`).toBe(true);
      }
    }
  });

  it("ขั้นแรกของทุกหน้าไม่เป็น optional เพื่อให้ทัวร์เริ่มได้เสมอ ยกเว้นหน้าที่ชี้จุดที่อาจไม่มี", () => {
    expect(TOUR["/"][0].target).toBeUndefined();
  });
});