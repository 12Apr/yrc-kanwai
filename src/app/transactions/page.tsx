"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { useData } from "@/lib/data-context";
import { INCOME_TYPES, INCOME_TYPE_INFO, type IncomeType } from "@/lib/types";
import { num, thDate } from "@/lib/utils";

function List() {
  const { txs, updateTx, removeTx, resetAll, mode } = useData();
  const sp = useSearchParams();
  const [only, setOnly] = useState(sp.get("filter") === "unknown");
  const list = only ? txs.filter((t) => t.kind === "income" && (t.incomeType ?? "unknown") === "unknown") : txs;
  const unknown = txs.filter((t) => t.kind === "income" && (t.incomeType ?? "unknown") === "unknown").length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">รายการทั้งหมด</h1>
        <Button size="sm" variant={only ? "default" : "outline"} onClick={() => setOnly(!only)}>
          {only ? "แสดงทั้งหมด" : `รอยืนยัน (${unknown})`}
        </Button>
      </div>

      <Card>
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
        <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => confirm("ลบข้อมูลทั้งหมดของคุณ?") && resetAll()}>
          ลบข้อมูลของฉันทั้งหมด{mode === "local" ? " (ในเบราว์เซอร์นี้)" : ""}
        </Button>
      </div>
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
