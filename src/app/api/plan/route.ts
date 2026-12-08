import { NextResponse } from "next/server";
import { GROUPS, parsePlan, sanitizePlanItems } from "@/lib/plan";

/**
 * AI ทำหน้าที่เดียว: แยกข้อความค่าใช้จ่ายเป็นรายการ (ชื่อ จำนวน ต่อวัน/สัปดาห์/เดือน/ปี หมวด)
 * ไม่ส่งรายได้หรือข้อมูลการเงินอื่นไปให้ AI และ AI ไม่คิดเลข (คูณเป็นยอดต่อเดือนในโค้ด)
 * ไม่มี key หรือเรียกไม่สำเร็จ → ใช้กฎ (parsePlan) แทนเสมอ
 */
export async function POST(req: Request) {
  const { text } = (await req.json().catch(() => ({}))) as { text?: string };
  if (!text || typeof text !== "string" || text.length > 600) return NextResponse.json({ error: "bad input" }, { status: 400 });
  const fallback = { items: parsePlan(text), source: "rules" as const };
  const gemini = process.env.GEMINI_API_KEY;
  const claude = process.env.ANTHROPIC_API_KEY;
  if (!gemini && !claude) return NextResponse.json(fallback);
  // กฎอ่านได้ครบและไม่มีรายการ "อื่น ๆ"/ไม่มีชื่อ → ไม่ต้องเรียก AI
  if (fallback.items.length && fallback.items.every((i) => i.group !== "อื่น ๆ" && i.name !== "รายการ")) return NextResponse.json(fallback);

  const system = `You split a Thai description of someone's expenses into JSON. Output JSON only.
Output: {"items":[{"name":short Thai label,"amount":number as written,"per":"day"|"week"|"month"|"year","group":one of ${JSON.stringify(GROUPS)}}]}
Rules: "per" is how often the amount is paid as the user said it (วันละ/ทุกวัน=day, สัปดาห์ละ=week, otherwise month unless ปีละ). Do NOT multiply or convert amounts. Never invent items or amounts; skip anything without an amount. Max 30 items.
Example: "ค่าห้อง 6000 ข้าววันละ 150 เน็ต 600 ดูหนังเดือนละ 2 ครั้ง ครั้งละ 250" -> {"items":[{"name":"ค่าห้อง","amount":6000,"per":"month","group":"ที่อยู่อาศัย"},{"name":"ข้าว","amount":150,"per":"day","group":"อาหาร"},{"name":"เน็ต","amount":600,"per":"month","group":"สาธารณูปโภคและเน็ต"},{"name":"ดูหนัง 2 ครั้ง","amount":500,"per":"month","group":"บันเทิงและช้อปปิ้ง"}]}`;
  try {
    let out = "";
    if (gemini) {
      const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": gemini, "content-type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0, maxOutputTokens: 1500, ...(model.includes("2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) {
        console.error("[plan] Gemini", res.status, (await res.text()).slice(0, 300));
        return NextResponse.json(fallback);
      }
      const data = await res.json();
      out = (data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
    } else {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": claude!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5", max_tokens: 1500, system, messages: [{ role: "user", content: text }] }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) return NextResponse.json(fallback);
      const data = await res.json();
      out = data?.content?.[0]?.text ?? "";
    }
    const json = JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1));
    const items = sanitizePlanItems(json?.items);
    return NextResponse.json(items ? { items, source: "ai" } : fallback);
  } catch (e) {
    console.error("[plan] error", e);
    return NextResponse.json(fallback);
  }
}