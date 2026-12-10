import { describe, expect, it } from "vitest";
import { asksToCalculate, faqAnswer, looksLikeCalculation, sanitizeMessages } from "../chat-guard";

describe("chat guard: ไม่คำนวณภาษี", () => {
  it("ขอให้คำนวณจากตัวเลข → กั้น", () => {
    expect(asksToCalculate("ช่วยคำนวณภาษีให้หน่อย รายได้ 500,000 บาท")).toBe(true);
    expect(asksToCalculate("ฟรีแลนซ์ได้ปีละ 360000 ต้องจ่ายภาษีเท่าไหร่")).toBe(true);
    expect(asksToCalculate("ขอคืนภาษีได้เท่าไหร่ ถูกหัก 12000")).toBe(true);
  });
  it("ถามหลักการ/ขั้นตอน → ผ่านไปให้ AI", () => {
    expect(asksToCalculate("ภาษีคิดยังไง")).toBe(false);
    expect(asksToCalculate("ใบ 50 ทวิ ใช้ทำอะไร")).toBe(false);
    expect(asksToCalculate("ต้องยื่นภาษีไหม")).toBe(false);
    expect(asksToCalculate("ยื่นภาษีปี 2568 ต้องเตรียมอะไร")).toBe(false);
  });
  it("คำตอบที่มีการคำนวณหลุดมา → ตรวจเจอ", () => {
    expect(looksLikeCalculation("ภาษีที่ต้องจ่ายประมาณ 2,500 บาท")).toBe(true);
    expect(looksLikeCalculation("เงินได้ 200,000 × 5% = 10,000")).toBe(true);
    expect(looksLikeCalculation("150,000 บาทแรกได้รับยกเว้น และขั้นถัดไปเสียอัตราก้าวหน้า")).toBe(false);
  });
  it("ตรวจรูปแบบข้อความที่ส่งมา", () => {
    expect(sanitizeMessages([{ role: "user", content: "สวัสดี" }])).toHaveLength(1);
    expect(sanitizeMessages([{ role: "assistant", content: "x" }])).toBeNull();
    expect(sanitizeMessages("x")).toBeNull();
    expect(sanitizeMessages([{ role: "system", content: "x" }])).toBeNull();
  });
  it("FAQ สำรองเมื่อไม่มี AI", () => {
    expect(faqAnswer("ฟรีแลนซ์ต้องยื่นไหม")).toContain("เป็นคนละเรื่อง");
    expect(faqAnswer("อากาศวันนี้")).toBeNull();
  });
});

import { claimsRecorded } from "@/lib/chat-guard";

describe("claimsRecorded", () => {
  it("detects false recording claims", () => {
    expect(claimsRecorded('บันทึก "ค่ากาแฟ 300 บาท" เรียบร้อยค่ะ')).toBe(true);
    expect(claimsRecorded("จดให้แล้วนะคะ")).toBe(true);
  });
  it("passes normal advice", () => {
    expect(claimsRecorded("ควรกันเงินภาษีไว้ทุกเดือนครับ")).toBe(false);
    expect(claimsRecorded("แชตนี้จดรายการให้ไม่ได้ครับ")).toBe(false);
  });
});