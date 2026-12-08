"use client";

import { useState } from "react";
import { Sparkles, PencilLine, AlertTriangle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useData } from "@/lib/data-context";
import { applyLearned, learnFrom, parseMany, type Parsed } from "@/lib/parse";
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

function Editor({ draft, setDraft, lowConfidence, uid = "e" }: { draft: Draft; setDraft: (d: Draft) => void; lowConfidence?: boolean; uid?: string }) {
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
          <Label htmlFor={`${uid}-amt`}>จำนวนเงิน (บาท)</Label>
          <Input id={`${uid}-amt`} inputMode="decimal" value={draft.amount} onChange={(e) => set({ amount: e.target.value })} placeholder="0" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${uid}-dt`}>วันที่</Label>
          <Input id={`${uid}-dt`} type="date" value={draft.date} onChange={(e) => set({ date: e.target.value })} />
        </div>
      </div>
      {draft.kind === "expense" ? (
        <div className="space-y-1.5">
          <Label htmlFor={`${uid}-cat`}>หมวด</Label>
          <Select id={`${uid}-cat`} value={draft.category} onChange={(e) => set({ category: e.target.value })}>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </div>
      ) : (
        <>
          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-it`}>เงินก้อนนี้คืออะไร</Label>
            <Select
              id={`${uid}-it`}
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
            <Label htmlFor={`${uid}-wh`}>ถูกหักภาษี ณ ที่จ่ายไว้ (ถ้ามี)</Label>
            <Input id={`${uid}-wh`} inputMode="decimal" value={draft.withheld} onChange={(e) => set({ withheld: e.target.value })} placeholder="0" />
          </div>
        </>
      )}
    </div>
  );
}

type Entry = { draft: Draft; parsed: Parsed | null };

const toDraft = (p: Parsed): Draft => ({
  kind: p.kind,
  amount: p.amount ? String(p.amount) : "",
  category: p.kind === "expense" ? p.category : "อื่น ๆ",
  incomeType: p.incomeType ?? "unknown",
  date: todayStr(),
  withheld: p.withheld ? String(p.withheld) : "",
  note: p.note,
});

export function QuickAdd() {
  const { addTx, profile, saveProfile } = useData();
  const [mode, setMode] = useState<"ai" | "manual">("ai");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [manual, setManual] = useState<Draft>(emptyDraft());
  const [savedCount, setSavedCount] = useState(0);

  const list: Entry[] = mode === "manual" ? [{ draft: manual, parsed: null }] : entries;
  const showEditor = list.length > 0;

  async function parse() {
    if (!text.trim()) return;
    setBusy(true);
    let items: Parsed[];
    try {
      const res = await fetch("/api/parse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
      const data = res.ok ? await res.json() : null;
      items = Array.isArray(data?.items) && data.items.length ? data.items : data?.kind ? [data] : parseMany(text);
    } catch {
      items = parseMany(text);
    }
    setBusy(false);
    setEntries(items.map((p) => applyLearned(p, profile.learned)).map((p) => ({ parsed: p, draft: toDraft(p) })));
  }

  const setEntryDraft = (idx: number, d: Draft) =>
    mode === "manual" ? setManual(d) : setEntries((es) => es.map((e, i) => (i === idx ? { ...e, draft: d } : e)));

  async function save() {
    const valid = list.filter((e) => parseFloat(e.draft.amount.replace(/,/g, "")) > 0);
    if (!valid.length) return;
    const learned = { ...(profile.learned ?? {}) };
    let learnedChanged = false;
    for (const { draft, parsed } of valid) {
      if (parsed) {
        const hit = learnFrom(parsed, { kind: draft.kind, category: draft.category, incomeType: draft.incomeType }, draft.note);
        if (hit && learned[hit[0]] !== hit[1]) { learned[hit[0]] = hit[1]; learnedChanged = true; }
      }
      const amount = parseFloat(draft.amount.replace(/,/g, ""));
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
    }
    if (learnedChanged) await saveProfile({ ...profile, learned });
    setText("");
    setEntries([]);
    setManual(emptyDraft());
    setSavedCount(valid.length);
    setTimeout(() => setSavedCount(0), 2500);
  }

  const allHaveAmount = list.every((e) => parseFloat(e.draft.amount.replace(/,/g, "")) > 0);
  const multi = list.length > 1;

  return (
    <Card>
      <CardHeader>
        <CardTitle>จดรายการ</CardTitle>
        <CardDescription>พิมพ์ประโยคสั้น ๆ แล้วให้ระบบแยกให้ พิมพ์หลายรายการในบรรทัดเดียวได้ ผู้ใช้กดยืนยันทุกครั้ง</CardDescription>
        <div className="mt-2 grid grid-cols-2 gap-2" role="tablist">
          <Button variant={mode === "ai" ? "default" : "outline"} size="sm" onClick={() => { setMode("ai"); setEntries([]); }} role="tab">
            <Sparkles className="h-4 w-4" /> พิมพ์ภาษาคน
          </Button>
          <Button variant={mode === "manual" ? "default" : "outline"} size="sm" onClick={() => { setMode("manual"); setEntries([]); }} role="tab">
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
              placeholder='เช่น "กาแฟ 80" หรือหลายรายการ "แม่โอนค่านวด 500 พี่ให้ค่าข้าว 100"'
              aria-label="พิมพ์รายการ"
            />
            <Button onClick={parse} disabled={busy || !text.trim()}>
              {busy ? "…" : "แยกให้"}
            </Button>
          </div>
        )}

        {showEditor && (
          <div className="space-y-3">
            {multi && <p className="text-sm font-semibold" data-testid="multi-count">แยกได้ {list.length} รายการ ตรวจและแก้ได้ก่อนบันทึก</p>}
            {list.map((e, idx) => {
              const lowConf = e.parsed?.confidence === "low";
              return (
                <div key={idx} data-testid="entry" className="space-y-3 rounded-md border bg-muted/40 p-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {multi && <Badge variant="secondary">รายการที่ {idx + 1}</Badge>}
                    {e.parsed && <Badge variant="secondary">{e.parsed.source === "ai" ? "แยกโดย AI" : e.parsed.source === "learned" ? "จำจากที่คุณเคยแก้" : "แยกโดยกฎ"}</Badge>}
                    {e.parsed && !multi && <span>ตรวจและแก้ได้ก่อนบันทึก</span>}
                    {multi && e.draft.note && <span className="min-w-0 flex-1 truncate">{e.draft.note}</span>}
                    {multi && mode === "ai" && (
                      <button type="button" aria-label="ลบรายการนี้" className="ml-auto rounded p-1 hover:bg-accent" onClick={() => setEntries((es) => es.filter((_, i) => i !== idx))}>
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  {lowConf && e.draft.kind === "income" && (
                    <div className="flex gap-2 rounded-md bg-warm-soft p-2.5 text-sm text-warm">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>ระบบไม่แน่ใจว่าเงินก้อนนี้ต้องเสียภาษีหรือไม่ ช่วยเลือกประเภทให้หน่อย ถ้ายังไม่แน่ใจ ระบบจะกันภาษีเผื่อไว้ก่อน</span>
                    </div>
                  )}
                  <Editor uid={`e${idx}`} draft={e.draft} setDraft={(d) => setEntryDraft(idx, d)} lowConfidence={lowConf} />
                </div>
              );
            })}
            <Button className="w-full" onClick={save} disabled={!allHaveAmount}>
              {multi ? `บันทึกทั้งหมด ${list.length} รายการ` : "บันทึกรายการ"}
            </Button>
          </div>
        )}
        {savedCount > 0 && <p className="text-sm font-semibold text-primary">บันทึกแล้ว {savedCount > 1 ? `${savedCount} รายการ ` : ""}✓</p>}
      </CardContent>
    </Card>
  );
}