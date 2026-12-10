import { NextResponse } from "next/server";
import { parseMany, sanitizeAi, type Parsed } from "@/lib/parse";
import { matchPile } from "@/lib/pile-match";
import { EXPENSE_CATEGORIES, INCOME_TYPES, type Pile } from "@/lib/types";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { text?: string; piles?: unknown; today?: unknown };
  const text = body.text;
  if (!text || typeof text !== "string" || text.length > 300) {
    return NextResponse.json({ error: "bad input" }, { status: 400 });
  }
  const today = typeof body.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : undefined;
  const piles: Pile[] = Array.isArray(body.piles)
    ? body.piles
        .slice(0, 20)
        .filter((p): p is { id: string; name: string } => !!p && typeof p.id === "string" && typeof p.name === "string" && p.id.length <= 60 && p.name.length <= 60)
        .map((p) => ({ id: p.id, name: p.name, mode: "amount" as const, value: 0 }))
    : [];
  const pileIds = new Set(piles.map((p) => p.id));
  const withPile = (items: Parsed[]): Parsed[] =>
    items.map((p) => {
      if (p.kind !== "expense" || !piles.length) return { ...p, pile: undefined };
      const id = p.pile && pileIds.has(p.pile) ? p.pile : matchPile(p, piles);
      return { ...p, pile: id ?? undefined };
    });
  const fallback = { items: withPile(parseMany(text, today)) };
  const gemini = process.env.GEMINI_API_KEY;
  const claude = process.env.ANTHROPIC_API_KEY;
  if (!gemini && !claude) return NextResponse.json(fallback);
  const unsure = (p: Parsed) =>
    p.confidence === "low" || (p.kind === "expense" && (p.category === "อื่น ๆ" || (piles.length > 0 && !p.pile)));
  if (!fallback.items.some(unsure)) return NextResponse.json(fallback);

  try {
    const system = `You convert one Thai bookkeeping sentence into JSON. Output JSON only, no prose.
The sentence may contain SEVERAL entries (e.g. "แม่โอนค่านวด 500 พี่ให้ค่าข้าว 100"): split them, one object per entry, in order.
Output: {"items":[ENTRY,...]} where ENTRY = {"note":the part of the sentence for this entry,"kind":"income"|"expense","amount":number,"category":one of ${JSON.stringify(EXPENSE_CATEGORIES)} (expense only),"incomeType":one of ${JSON.stringify(INCOME_TYPES)} (income only),"withheld":number|null,${piles.length ? `"pile":the id of the best matching pile from ${JSON.stringify(piles.map((p) => ({ id: p.id, name: p.name })))} or null (expense only),` : ""}"confidence":"high"|"low"}.
Rules: A person (mother, sibling, friend, partner, client) who transfers/gives money TO the user ("แม่โอน…", "พี่ให้ค่าข้าว") is income: relatives/friends giving money = incomeType "family"; clients paying for work = "freelance". Pay from an employer such as overtime (โอที/OT), bonus, allowance is income of incomeType "salary". Max 10 entries.
Examples:
"แม่โอนค่านวด 500 พี่ให้ค่าข้าว 100" -> {"items":[{"note":"แม่โอนค่านวด 500","kind":"income","amount":500,"incomeType":"family","confidence":"high"},{"note":"พี่ให้ค่าข้าว 100","kind":"income","amount":100,"incomeType":"family","confidence":"high"}]}
"ไอศกรีม 55 ได้ค่าสอนพิเศษ 800 รถเมล์ 15" -> {"items":[{"note":"ไอศกรีม 55","kind":"expense","amount":55,"category":"อาหาร","confidence":"high"},{"note":"ได้ค่าสอนพิเศษ 800","kind":"income","amount":800,"incomeType":"freelance","confidence":"high"},{"note":"รถเมล์ 15","kind":"expense","amount":15,"category":"เดินทาง","confidence":"high"}]}
"ลูกค้าโอนค่าออกแบบ 10000 หัก 3%" -> {"items":[{"note":"ลูกค้าโอนค่าออกแบบ 10000 หัก 3%","kind":"income","amount":10000,"incomeType":"freelance","withheld":300,"confidence":"high"}]}
"โอนให้เพื่อน 500" -> {"items":[{"note":"โอนให้เพื่อน 500","kind":"expense","amount":500,"category":"อื่น ๆ","confidence":"high"}]} money from family/own accounts/friends repaying/loan return/refund is NOT taxable income. If a close relative (mother, father, partner) sends money as payment for work, or you are unsure, use incomeType "unknown" and confidence "low". If the sentence names the work paid for (e.g. "พี่โอนค่าจ้างทำโปสเตอร์"), treat พี่/น้อง/ป้า/ลุง as a client: incomeType "freelance", confidence "high". Money the user sends out to others ("โอนให้", paying subcontractors / "ค่าจ้างช่วง") is an expense, not income. Selling goods ("ขายของได้") is income of type "selling". Never compute tax. Never invent amounts.`;

    let out = "";
    if (gemini) {
      const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": gemini, "content-type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0, maxOutputTokens: 900 },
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
          max_tokens: 900,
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
    const raws: unknown[] = Array.isArray(json?.items) ? json.items : [json];
    const items = raws.slice(0, 10).map((r) => sanitizeAi(r, text));
    if (!items.length || items.some((x) => !x)) return NextResponse.json(fallback);
    const ai = items as Parsed[];
    const dates = fallback.items.map((x) => x.date);
    const same = dates.length > 0 && dates.every((d) => d === dates[0]);
    const withDate = ai.map((a, i) => ({ ...a, date: ai.length === dates.length ? dates[i] : same ? dates[0] : undefined }));
    const merged = ai.length === fallback.items.length ? fallback.items.map((r, i) => (unsure(r) ? withDate[i] : r)) : withDate;
    return NextResponse.json({ items: withPile(merged) });
  } catch {
    return NextResponse.json(fallback);
  }
}