import { NextResponse } from "next/server";
import { parseWithRules, sanitizeAi } from "@/lib/parse";
import { EXPENSE_CATEGORIES, INCOME_TYPES } from "@/lib/types";

/**
 * AI ทำหน้าที่เดียว: แปลงประโยคภาษาคนเป็นรายการ (JSON) ให้ผู้ใช้กดยืนยัน
 * AI ไม่คำนวณภาษี — ภาษีคำนวณโดย calculateTax() เท่านั้น
 * ถ้าไม่มี GEMINI_API_KEY / ANTHROPIC_API_KEY หรือเรียกไม่สำเร็จ จะ fallback เป็นกฎ (rules) เสมอ
 */
export async function POST(req: Request) {
  const { text } = (await req.json().catch(() => ({}))) as { text?: string };
  if (!text || typeof text !== "string" || text.length > 300) {
    return NextResponse.json({ error: "bad input" }, { status: 400 });
  }
  const fallback = parseWithRules(text);
  const gemini = process.env.GEMINI_API_KEY;
  const claude = process.env.ANTHROPIC_API_KEY;
  if (!gemini && !claude) return NextResponse.json(fallback);

  try {
    const system = `You convert one Thai bookkeeping sentence into JSON. Output JSON only, no prose.
Schema: {"kind":"income"|"expense","amount":number,"category":one of ${JSON.stringify(EXPENSE_CATEGORIES)} (expense only),"incomeType":one of ${JSON.stringify(INCOME_TYPES)} (income only),"withheld":number|null,"confidence":"high"|"low"}.
Rules: money from family/own accounts/friends repaying/loan return/refund is NOT taxable income. If family sends money as payment for work, or you are unsure, use incomeType "unknown" and confidence "low". Money the user sends out to others ("โอนให้", paying subcontractors / "ค่าจ้างช่วง") is an expense, not income. Selling goods ("ขายของได้") is income of type "selling". Never compute tax. Never invent amounts.`;

    let out = "";
    if (gemini) {
      // Gemini (มี free tier) — ตั้งชื่อรุ่นผ่าน GEMINI_MODEL
      const model = process.env.GEMINI_MODEL || "gemini-2.5-flash-lite";
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": gemini, "content-type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0, maxOutputTokens: 300 },
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return NextResponse.json(fallback);
      const data = await res.json();
      out = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    } else {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": claude!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({
          model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
          max_tokens: 300,
          system,
          messages: [{ role: "user", content: text }],
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return NextResponse.json(fallback);
      const data = await res.json();
      out = data?.content?.[0]?.text ?? "";
    }
    const json = JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1));
    const parsed = sanitizeAi(json, text);
    return NextResponse.json(parsed ?? fallback);
  } catch {
    return NextResponse.json(fallback);
  }
}