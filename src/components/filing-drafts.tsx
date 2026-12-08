"use client";

import { BouncingDots, PageLoading } from "@/components/ui/bouncing-dots";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Bot, Check, ChevronDown, Info, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/store";
import { auditSnapshot, MAX_FILINGS, type FilingSnapshot } from "@/lib/filing-snapshot";
import { baht, cn } from "@/lib/utils";

type Row = { id: string; name: string; form: "90" | "91"; taxYear: number; createdAt: string; snapshot: FilingSnapshot };

const ERR: Record<string, string> = {
  "409": "ชื่อซ้ำกับแบบอื่น",
  "400": "ข้อมูลไม่ถูกต้อง",
};
const msgOf = (e: unknown) => {
  const m = String((e as Error)?.message ?? "");
  const code = m.match(/→ (\d+)/)?.[1];
  return (code && ERR[code]) || "ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง";
};

/** หน้ารวมแบบที่สร้างไว้ (สูงสุด 3) เรียงแบบล่าสุดไว้บนสุด ส่งให้น้องกันตรวจก่อนยื่นจริงได้ */
export function FilingDrafts() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmRow, setConfirmRow] = useState<Row | null>(null);

  const load = useCallback(async () => {
    try {
      const list = (await api<{ filings: Row[] }>("/api/filings")).filings;
      setRows([...list].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)));
    } catch {
      setRows([]);
      setErr("โหลดรายการแบบไม่สำเร็จ (ต้องเข้าสู่ระบบและตั้งค่าฐานข้อมูล)");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function rename(id: string) {
    setBusy(true);
    setErr("");
    try {
      await api(`/api/filings/${id}`, "PATCH", { name: editName.trim() });
      setEditing(null);
      await load();
    } catch (e) {
      setErr(msgOf(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!confirmRow) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setConfirmRow(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmRow]);

  async function remove(r: Row) {
    setConfirmRow(null);
    setBusy(true);
    setErr("");
    try {
      await api(`/api/filings/${r.id}`, "DELETE");
      await load();
    } catch (e) {
      setErr(msgOf(e));
    } finally {
      setBusy(false);
    }
  }
  const review = (r: Row) => window.dispatchEvent(new CustomEvent("ruko:review", { detail: { id: r.id, name: r.name } }));

  return (
    <div className="space-y-3" data-testid="filing-drafts">
      {err && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-destructive" role="alert">{err}</p>}
      {rows === null && <PageLoading />}
      <ul className="space-y-3">
        {rows?.map((r, idx) => {
          const findings = auditSnapshot(r.snapshot);
          const warn = findings.filter((f) => f.level === "warn").length;
          const open = openId === r.id;
          const res = r.snapshot.result;
          return (
            <li key={r.id} className={cn("rounded-2xl border bg-card p-4 shadow-sm", idx === 0 && "border-primary/40")} data-testid="draft-item">
              <div className="flex items-start justify-between gap-2">
                {editing === r.id ? (
                  <div className="flex flex-1 gap-2">
                    <Input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={40} aria-label="ชื่อแบบใหม่" className="h-10 rounded-xl" />
                    <Button type="button" size="sm" className="h-10" onClick={() => rename(r.id)} disabled={busy || !editName.trim()} aria-label="บันทึกชื่อ">
                      <Check className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-base font-semibold">
                      <span className="truncate">{r.name}</span>
                      {idx === 0 && <Badge variant="secondary" className="shrink-0">ล่าสุด</Badge>}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      ภ.ง.ด.{r.form} · ปี {r.taxYear} · {new Date(r.createdAt).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                  </div>
                )}
                {editing !== r.id && (
                  <div className="flex shrink-0 items-center gap-1">
                    <Button type="button" size="sm" variant="ghost" aria-label="เปลี่ยนชื่อ" onClick={() => { setEditing(r.id); setEditName(r.name); }}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button type="button" size="sm" variant="ghost" aria-label="ลบแบบ" onClick={() => setConfirmRow(r)} data-testid="draft-delete">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>

              <p className="mt-2 text-2xl font-bold text-primary">
                {res.payable > 0 ? `ต้องจ่าย ${baht(res.payable)}` : res.refund > 0 ? `ขอคืน ${baht(res.refund)}` : "ไม่ต้องจ่าย"}
              </p>

              <div className="mt-3 flex items-center gap-2">
                <Button type="button" className="h-10 flex-1 rounded-xl" onClick={() => review(r)} data-testid="draft-review">
                  <Bot className="h-4 w-4" aria-hidden /> ให้น้องกันตรวจ
                </Button>
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : r.id)}
                  aria-expanded={open}
                  className="flex h-10 items-center gap-1 rounded-xl border px-3 text-xs font-semibold text-muted-foreground"
                >
                  {warn > 0 && <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden />}
                  ผลตรวจเบื้องต้น ({findings.length})
                  <ChevronDown className={cn("h-4 w-4 transition", open && "rotate-180")} aria-hidden />
                </button>
              </div>

              {open && (
                <ul className="mt-3 space-y-1.5 rounded-xl bg-muted/50 p-3 text-xs">
                  {findings.length === 0 && <li>ไม่พบจุดผิดปกติจากกฎเบื้องต้น</li>}
                  {findings.map((f, i) => (
                    <li key={i} className="flex gap-1.5">
                      {f.level === "warn" ? <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" /> : <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                      <span>{f.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {rows && rows.length < MAX_FILINGS && (
        <Link
          href="/checklist"
          data-testid="draft-add"
          aria-label="สร้างแบบยื่นภาษีใหม่"
          className="flex min-h-[112px] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-primary/30 text-primary/70 transition hover:border-primary/60 hover:bg-primary/5"
        >
          <Plus className="h-8 w-8" aria-hidden />
          <span className="text-xs font-semibold">สร้างแบบใหม่</span>
        </Link>
      )}
      <p className="text-center text-xs text-muted-foreground">
        KunWai คือเว็บแอปพลิเคชั่นช่วยในการวางแผนการเงินเเละภาษีสามารถผิดพลาดได้
      </p>
      {confirmRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setConfirmRow(null)}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="del-title"
            data-testid="delete-dialog"
            className="w-full max-w-sm space-y-4 rounded-3xl bg-background p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-destructive">
                <Trash2 className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 id="del-title" className="text-base font-bold">ลบแบบนี้ใช่ไหม</h2>
                <p className="mt-1 break-words text-sm text-muted-foreground">
                  &ldquo;{confirmRow.name}&rdquo; จะถูกลบถาวร กู้คืนไม่ได้
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={() => setConfirmRow(null)} data-testid="delete-cancel">
                ยกเลิก
              </Button>
              <Button type="button" className="h-11 rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => remove(confirmRow)} disabled={busy} data-testid="delete-confirm">
                ลบแบบ
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}