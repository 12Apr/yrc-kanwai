"use client";

import { BouncingDots, PageLoading } from "@/components/ui/bouncing-dots";
import { useState } from "react";
import { Sparkles, PencilLine, AlertTriangle, Info, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useData } from "@/lib/data-context";
import { applyLearned, learnFrom, parseMany, type Parsed } from "@/lib/parse";
import { todayStr } from "@/lib/tax/estimate";
import { matchPile } from "@/lib/pile-match";
import { EXPENSE_CATEGORIES, INCOME_TYPES, INCOME_TYPE_INFO, type IncomeType, type Pile } from "@/lib/types";
import { cn } from "@/lib/utils";

type Draft = {
  kind: "income" | "expense";
  amount: string;
  category: string;
  pile: string;
  incomeType: IncomeType;
  date: string;
  withheld: string;
  note: string;
};

const emptyDraft = (): Draft => ({
  kind: "expense",
  amount: "",
  category: "อาหาร",
  pile: "",
  incomeType: "freelance",
  date: todayStr(),
  withheld: "",
  note: "",
});

function Editor({ draft, setDraft, lowConfidence, uid = "e", piles = [] }: { draft: Draft; setDraft: (d: Draft) => void; lowConfidence?: boolean; uid?: string; piles?: Pile[] }) {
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
          {piles.length > 0 && (
            <div className="space-y-1.5 pt-1.5">
              <Label htmlFor={`${uid}-pile`}>กองเงิน</Label>
              <Select id={`${uid}-pile`} value={draft.pile} onChange={(e) => set({ pile: e.target.value })}>
                <option value="">ไม่ระบุกอง</option>
                {piles.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </Select>
            </div>
          )}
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
  pile: p.kind === "expense" ? (p.pile ?? "") : "",
  incomeType: p.incomeType ?? "unknown",
  date: p.date ?? todayStr(),
  withheld: p.withheld ? String(p.withheld) : "",
  note: p.note,
});

export function QuickAdd() {
  const { addTx, profile, saveProfile } = useData();
  const [mode, setMode] = useState<"ai" | "manual">("ai");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [manual, setManual] = useState<Draft>(emptyDraft());
  const [savedCount, setSavedCount] = useState(0);

  const list: Entry[] = mode === "manual" ? [{ draft: manual, parsed: null }] : entries;
  const showEditor = list.length > 0;

  async function parse() {
    if (!text.trim() || busy) return;
    setBusy(true);
    setEntries([]);
    const started = Date.now();
    let items: Parsed[];
    try {
      const res = await fetch("/api/parse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, today: todayStr(), piles: (profile.piles ?? []).map((p) => ({ id: p.id, name: p.name })) }) });
      const data = res.ok ? await res.json() : null;
      items = Array.isArray(data?.items) && data.items.length ? data.items : data?.kind ? [data] : parseMany(text, todayStr());
    } catch {
      items = parseMany(text, todayStr());
    }
    const wait = 700 - (Date.now() - started);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    setBusy(false);
    setEntries(items.map((p) => applyLearned(p, profile.learned)).map((p) => ({ parsed: p, draft: toDraft(p) })));
  }

  const setEntryDraft = (idx: number, d: Draft) =>
    mode === "manual" ? setManual(d) : setEntries((es) => es.map((e, i) => (i === idx ? { ...e, draft: d } : e)));

  async function save() {
    if (saving) return;
    const valid = list.filter((e) => parseFloat(e.draft.amount.replace(/,/g, "")) > 0);
    if (!valid.length) return;
    setSaving(true);
    try {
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
        pile: !isIncome ? draft.pile || matchPile({ category: draft.category, note: draft.note }, profile.piles ?? []) || undefined : undefined,
        withheld: isIncome && draft.withheld ? parseFloat(draft.withheld) || undefined : undefined,
      });
    }
    if (learnedChanged) await saveProfile({ ...profile, learned });
    setText("");
    setEntries([]);
    setManual(emptyDraft());
    setSavedCount(valid.length);
    setTimeout(() => setSavedCount(0), 2500);
    } finally {
      setSaving(false);
    }
  }

  const allHaveAmount = list.every((e) => parseFloat(e.draft.amount.replace(/,/g, "")) > 0);
  const multi = list.length > 1;

  return (
    <section className="rounded-2xl border bg-card p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
          <PencilLine className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-base font-semibold leading-tight">จดรายการ</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">พิมพ์ได้หลายรายการในบรรทัดเดียว แล้วตรวจสอบก่อนบันทึก</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1" role="tablist">
        {([
          ["ai", "พิมพ์ภาษาคน", Sparkles],
          ["manual", "กรอกเอง", PencilLine],
        ] as const).map(([k, label, Icon]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={mode === k}
            onClick={() => {
              setMode(k);
              setEntries([]);
            }}
            className={cn(
              "flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors",
              mode === k ? "bg-card text-primary shadow-sm" : "text-muted-foreground",
            )}
          >
            <Icon className="h-4 w-4" aria-hidden /> {label}
          </button>
        ))}
      </div>

      <div className="mt-3 space-y-3">
        {mode === "ai" && (
          <>
            <div className="flex gap-2">
              <Input
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && parse()}
                placeholder="เช่น กาแฟ 80 รับงานออกแบบ 5000"
                aria-label="พิมพ์รายการ"
                disabled={busy}
                className="h-11 rounded-xl"
              />
              <Button onClick={parse} disabled={busy || !text.trim()} variant="secondary" className="h-11 shrink-0 rounded-xl px-4">
                <Sparkles className="h-4 w-4" aria-hidden /> {busy ? <BouncingDots label="กำลังแยก" /> : "แยกให้"}
              </Button>
            </div>
            {busy ? (
              <div className="flex items-center gap-3 rounded-md border border-dashed bg-muted/40 px-4 py-5 text-primary" data-testid="parse-loading">
                <BouncingDots label="กำลังแยกรายการ" />
                <span className="text-sm font-medium">น้องกันกำลังแยกรายการ รอสักครู่…</span>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Info className="h-3.5 w-3.5 shrink-0" aria-hidden /> ยังไม่บันทึกจนกว่าคุณจะยืนยัน
                </span>
              </div>
            )}
          </>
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
                  <Editor uid={`e${idx}`} draft={e.draft} setDraft={(d) => setEntryDraft(idx, d)} lowConfidence={lowConf} piles={profile.piles ?? []} />
                </div>
              );
            })}
            <Button className="w-full" onClick={save} disabled={!allHaveAmount || saving}>
              {saving ? <><BouncingDots className="text-primary-foreground" label="กำลังบันทึก" /> กำลังบันทึก</> : multi ? `บันทึกทั้งหมด ${list.length} รายการ` : "บันทึกรายการ"}
            </Button>
          </div>
        )}
        {savedCount > 0 && <p className="text-sm font-semibold text-primary">บันทึกแล้ว {savedCount > 1 ? `${savedCount} รายการ ` : ""}✓</p>}
      </div>
    </section>
  );
}