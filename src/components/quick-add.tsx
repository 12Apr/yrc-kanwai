"use client";

import { useState } from "react";
import { Sparkles, PencilLine, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useData } from "@/lib/data-context";
import { parseWithRules, type Parsed } from "@/lib/parse";
import { todayStr } from "@/lib/tax/estimate";
import { EXPENSE_CATEGORIES, INCOME_TYPES, INCOME_TYPE_INFO, type IncomeType } from "@/lib/types";
import { cn } from "@/lib/utils";

type Draft = {
  kind: "income" | "expense";
  amount: string;
  category: string;
  incomeType: IncomeType;
  date: string;
  withheld: string;
  note: string;
};

const emptyDraft = (): Draft => ({
  kind: "expense",
  amount: "",
  category: "อาหาร",
  incomeType: "freelance",
  date: todayStr(),
  withheld: "",
  note: "",
});

function Editor({ draft, setDraft, lowConfidence }: { draft: Draft; setDraft: (d: Draft) => void; lowConfidence?: boolean }) {
  const set = (p: Partial<Draft>) => setDraft({ ...draft, ...p });
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="ประเภทรายการ">
        {(["expense", "income"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => set({ kind: k })}
            className={cn(
              "h-10 rounded-md border text-sm font-semibold",
              draft.kind === k ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground",
            )}
          >
            {k === "expense" ? "รายจ่าย" : "รายรับ"}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="amt">จำนวนเงิน (บาท)</Label>
          <Input id="amt" inputMode="decimal" value={draft.amount} onChange={(e) => set({ amount: e.target.value })} placeholder="0" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="dt">วันที่</Label>
          <Input id="dt" type="date" value={draft.date} onChange={(e) => set({ date: e.target.value })} />
        </div>
      </div>
      {draft.kind === "expense" ? (
        <div className="space-y-1.5">
          <Label htmlFor="cat">หมวด</Label>
          <Select id="cat" value={draft.category} onChange={(e) => set({ category: e.target.value })}>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </div>
      ) : (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="it">เงินก้อนนี้คืออะไร</Label>
            <Select
              id="it"
              value={draft.incomeType}
              onChange={(e) => set({ incomeType: e.target.value as IncomeType })}
              className={cn(lowConfidence && draft.incomeType === "unknown" && "border-warm ring-2 ring-warm/30")}
            >
              {INCOME_TYPES.map((t) => (
                <option key={t} value={t}>
                  {INCOME_TYPE_INFO[t].label}
                  {INCOME_TYPE_INFO[t].taxable === true ? " · นับภาษี" : INCOME_TYPE_INFO[t].taxable === false ? " · ไม่นับภาษี" : ""}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wh">ถูกหักภาษี ณ ที่จ่ายไว้ (ถ้ามี)</Label>
            <Input id="wh" inputMode="decimal" value={draft.withheld} onChange={(e) => set({ withheld: e.target.value })} placeholder="0" />
          </div>
        </>
      )}
    </div>
  );
}

export function QuickAdd() {
  const { addTx } = useData();
  const [mode, setMode] = useState<"ai" | "manual">("ai");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [saved, setSaved] = useState(false);

  const showEditor = mode === "manual" || parsed !== null;

  async function parse() {
    if (!text.trim()) return;
    setBusy(true);
    let p: Parsed;
    try {
      const res = await fetch("/api/parse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
      p = res.ok ? await res.json() : parseWithRules(text);
    } catch {
      p = parseWithRules(text);
    }
    setBusy(false);
    setParsed(p);
    setDraft({
      kind: p.kind,
      amount: p.amount ? String(p.amount) : "",
      category: p.kind === "expense" ? p.category : "อื่น ๆ",
      incomeType: p.incomeType ?? "unknown",
      date: todayStr(),
      withheld: p.withheld ? String(p.withheld) : "",
      note: text,
    });
  }

  async function save() {
    const amount = parseFloat(draft.amount.replace(/,/g, ""));
    if (!amount || amount <= 0) return;
    const isIncome = draft.kind === "income";
    await addTx({
      kind: draft.kind,
      amount,
      category: isIncome ? INCOME_TYPE_INFO[draft.incomeType].label : draft.category,
      date: draft.date,
      incomeType: isIncome ? draft.incomeType : undefined,
      note: draft.note || undefined,
      withheld: isIncome && draft.withheld ? parseFloat(draft.withheld) || undefined : undefined,
    });
    setText("");
    setParsed(null);
    setDraft(emptyDraft());
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  const lowConf = parsed?.confidence === "low";

  return (
    <Card>
      <CardHeader>
        <CardTitle>จดรายการ</CardTitle>
        <CardDescription>พิมพ์ประโยคสั้น ๆ แล้วให้ระบบแยกให้ ผู้ใช้กดยืนยันทุกครั้ง</CardDescription>
        <div className="mt-2 grid grid-cols-2 gap-2" role="tablist">
          <Button variant={mode === "ai" ? "default" : "outline"} size="sm" onClick={() => { setMode("ai"); setParsed(null); }} role="tab">
            <Sparkles className="h-4 w-4" /> พิมพ์ภาษาคน
          </Button>
          <Button variant={mode === "manual" ? "default" : "outline"} size="sm" onClick={() => { setMode("manual"); setParsed(null); }} role="tab">
            <PencilLine className="h-4 w-4" /> กรอกเอง
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {mode === "ai" && (
          <div className="flex gap-2">
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && parse()}
              placeholder='เช่น "ได้ค่าจ้างออกแบบ 5,000 จากลูกค้า" หรือ "กาแฟ 80"'
              aria-label="พิมพ์รายการ"
            />
            <Button onClick={parse} disabled={busy || !text.trim()}>
              {busy ? "…" : "แยกให้"}
            </Button>
          </div>
        )}

        {showEditor && (
          <div className="space-y-3 rounded-md border bg-muted/40 p-3">
            {parsed && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="secondary">{parsed.source === "ai" ? "แยกโดย AI" : "แยกโดยกฎ"}</Badge>
                <span>ตรวจและแก้ได้ก่อนบันทึก</span>
              </div>
            )}
            {lowConf && draft.kind === "income" && (
              <div className="flex gap-2 rounded-md bg-warm-soft p-2.5 text-sm text-warm">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>ระบบไม่แน่ใจว่าเงินก้อนนี้ต้องเสียภาษีหรือไม่ ช่วยเลือกประเภทให้หน่อย ถ้ายังไม่แน่ใจ ระบบจะกันภาษีเผื่อไว้ก่อน</span>
              </div>
            )}
            <Editor draft={draft} setDraft={setDraft} lowConfidence={lowConf} />
            <Button className="w-full" onClick={save} disabled={!draft.amount}>
              บันทึกรายการ
            </Button>
          </div>
        )}
        {saved && <p className="text-sm font-semibold text-primary">บันทึกแล้ว ✓</p>}
      </CardContent>
    </Card>
  );
}
