"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { useData } from "@/lib/data-context";
import { pileOf } from "@/lib/pile-match";
import { INCOME_TYPES, INCOME_TYPE_INFO, type IncomeType } from "@/lib/types";
import { num, thDate } from "@/lib/utils";

function List() {
  const { txs, updateTx, removeTx, resetAll } = useData();
  const sp = useSearchParams();
  const [wipeOpen, setWipeOpen] = useState(false);
  const [only, setOnly] = useState(sp.get("filter") === "unknown");
  const cat = sp.get("category");
  const pileParam = sp.get("pile");
  const { profile } = useData();
  const piles = profile.piles ?? [];
  const pileName = pileParam === "none" ? "ยังไม่อยู่ในกองใด" : piles.find((p) => p.id === pileParam)?.name;
  const base = cat
    ? txs.filter((t) => t.category === cat)
    : pileParam
      ? txs.filter((t) => t.kind === "expense" && (pileParam === "none" ? !pileOf(t, piles) : pileOf(t, piles) === pileParam))
      : txs;
  const list = only ? base.filter((t) => t.kind === "income" && (t.incomeType ?? "unknown") === "unknown") : base;
  const unknown = txs.filter((t) => t.kind === "income" && (t.incomeType ?? "unknown") === "unknown").length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{cat ? `หมวด ${cat}` : pileParam === "none" ? "รายจ่ายที่ยังไม่อยู่ในกองใด" : pileName ? `กอง ${pileName}` : "รายการทั้งหมด"}</h1>
          {(cat || pileName) && (
            <Link href="/transactions" className="text-xs font-semibold text-primary">
              แสดงทั้งหมด
            </Link>
          )}
        </div>
        <Button size="sm" variant={only ? "default" : "outline"} onClick={() => setOnly(!only)} data-tour="tx-filter">
          {only ? "แสดงทั้งหมด" : `รอยืนยัน (${unknown})`}
        </Button>
      </div>

      <Card data-tour="tx-list">
        <CardContent className="p-0">
          <ul className="divide-y text-sm">
            {list.map((t) => (
              <li key={t.id} className="space-y-1.5 px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{t.note || t.category}</p>
                    <p className="text-xs text-muted-foreground">
                      {thDate(t.date)} · {t.category}
                      {t.withheld ? ` · หัก ณ ที่จ่าย ${num(t.withheld)}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={t.kind === "income" ? "font-semibold text-primary" : ""}>
                      {t.kind === "income" ? "+" : "−"}{num(t.amount)}
                    </span>
                    <button aria-label="ลบรายการ" onClick={() => removeTx(t.id)} className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                {t.kind === "expense" && piles.length > 0 && (
                  <Select
                    className="h-8 text-xs"
                    value={pileOf(t, piles) ?? ""}
                    aria-label="กองเงิน"
                    data-testid="tx-pile"
                    onChange={(e) => e.target.value && updateTx(t.id, { pile: e.target.value })}
                  >
                    {!pileOf(t, piles) && <option value="">เลือกกองเงิน…</option>}
                    {piles.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </Select>
                )}
                {t.kind === "income" && (
                  <div className="flex items-center gap-2">
                    <Select
                      className="h-8 text-xs"
                      value={t.incomeType ?? "unknown"}
                      aria-label="ประเภทรายรับ"
                      onChange={(e) => {
                        const v = e.target.value as IncomeType;
                        updateTx(t.id, { incomeType: v, category: INCOME_TYPE_INFO[v].label });
                      }}
                    >
                      {INCOME_TYPES.map((x) => (
                        <option key={x} value={x}>{INCOME_TYPE_INFO[x].label}</option>
                      ))}
                    </Select>
                    {INCOME_TYPE_INFO[t.incomeType ?? "unknown"].taxable === true && <Badge variant="secondary">นับภาษี</Badge>}
                    {INCOME_TYPE_INFO[t.incomeType ?? "unknown"].taxable === false && <Badge variant="outline">ไม่นับ</Badge>}
                    {INCOME_TYPE_INFO[t.incomeType ?? "unknown"].taxable === "ask" && <Badge variant="warm">รอยืนยัน</Badge>}
                  </div>
                )}
              </li>
            ))}
            {list.length === 0 && <li className="py-8 text-center text-muted-foreground">ไม่มีรายการ</li>}
          </ul>
        </CardContent>
      </Card>

      <div className="text-center">
        <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setWipeOpen(true)}>
          ลบข้อมูลของฉันทั้งหมด
        </Button>
      </div>

      {wipeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setWipeOpen(false)}>
          <div role="alertdialog" aria-modal="true" data-testid="wipe-dialog" className="w-full max-w-sm space-y-4 rounded-3xl bg-background p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-destructive">
                <Trash2 className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <h2 className="text-base font-bold">ลบข้อมูลทั้งหมดของคุณ?</h2>
                <p className="mt-1 text-sm text-muted-foreground">รายการ กอง และข้อมูลที่ตั้งไว้จะถูกลบ กู้คืนไม่ได้</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={() => setWipeOpen(false)}>ยกเลิก</Button>
              <Button type="button" className="h-11 rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { setWipeOpen(false); resetAll(); }}>ลบทั้งหมด</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense fallback={null}>
      <List />
    </Suspense>
  );
}