"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Bot, Check, Info, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/store";
import { auditSnapshot, MAX_FILINGS, type FilingSnapshot } from "@/lib/filing-snapshot";
import { baht } from "@/lib/utils";

type Row = { id: string; name: string; form: "90" | "91"; taxYear: number; createdAt: string; snapshot: FilingSnapshot };

const ERR: Record<string, string> = {
  "409": "สร้างไม่ได้: ชื่อซ้ำ หรือครบ 3 แบบแล้ว",
  "400": "ข้อมูลไม่ถูกต้อง",
};
const msgOf = (e: unknown) => {
  const m = String((e as Error)?.message ?? "");
  const code = m.match(/→ (\d+)/)?.[1];
  return (code && ERR[code]) || "ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง";
};

/** "แบบ" ที่บันทึกไว้ (สูงสุด 3) — ส่งให้น้องกันตรวจก่อนยื่นจริงได้ */
export function FilingDrafts({ snapshot, gaps, defaultName }: { snapshot: FilingSnapshot; gaps: string[]; defaultName: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setRows((await api<{ filings: Row[] }>("/api/filings")).filings);
    } catch {
      setRows([]);
      setErr("โหลดรายการแบบไม่สำเร็จ (ต้องเข้าสู่ระบบและตั้งค่าฐานข้อมูล)");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const full = (rows?.length ?? 0) >= MAX_FILINGS;
  const canCreate = gaps.length === 0 && !full && !busy;

  async function create() {
    const nm = (name.trim() || defaultName).slice(0, 40);
    setBusy(true);
    setErr("");
    try {
      await api("/api/filings", "POST", { name: nm, snapshot });
      setName("");
      await load();
    } catch (e) {
      setErr(msgOf(e));
    } finally {
      setBusy(false);
    }
  }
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
  async function remove(r: Row) {
    if (!window.confirm(`ลบแบบ "${r.name}" ใช่ไหม? ลบแล้วกู้คืนไม่ได้`)) return;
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
    <Card data-testid="filing-drafts">
      <CardHeader>
        <CardTitle className="text-sm">แบบที่บันทึกไว้ ({rows?.length ?? 0}/{MAX_FILINGS})</CardTitle>
        <CardDescription>บันทึกตัวเลขที่กรอกเป็น "แบบ" แล้วให้น้องกันช่วยตรวจก่อนยื่นจริง กันยื่นผิดแล้วโดนเรียกภาษีย้อนหลัง</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {gaps.length > 0 && (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900" data-testid="draft-gaps">
            <p className="mb-1 font-semibold">ข้อมูลยังไม่ครบ สร้างแบบไม่ได้</p>
            <ul className="list-disc pl-4">{gaps.map((g) => <li key={g}>{g}</li>)}</ul>
          </div>
        )}

        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={`ชื่อแบบ เช่น ${defaultName}`} disabled={full} data-testid="draft-name" />
          <Button type="button" onClick={create} disabled={!canCreate} data-testid="draft-create">
            <Plus className="mr-1 h-4 w-4" /> สร้างแบบ
          </Button>
        </div>
        {full && <p className="text-xs text-amber-700" data-testid="draft-limit">ครบ {MAX_FILINGS} แบบแล้ว ต้องลบแบบเก่าก่อนจึงจะสร้างใหม่ได้</p>}
        {err && <p className="text-xs text-destructive" role="alert">{err}</p>}

        {rows === null && <p className="text-xs text-muted-foreground">กำลังโหลด…</p>}
        {rows?.length === 0 && !err && <p className="text-xs text-muted-foreground">ยังไม่มีแบบ</p>}

        <ul className="space-y-2">
          {rows?.map((r) => {
            const findings = auditSnapshot(r.snapshot);
            const open = openId === r.id;
            return (
              <li key={r.id} className="rounded-md border p-3" data-testid="draft-item">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {editing === r.id ? (
                    <div className="flex flex-1 gap-2">
                      <Input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={40} aria-label="ชื่อแบบใหม่" />
                      <Button type="button" size="sm" onClick={() => rename(r.id)} disabled={busy || !editName.trim()}><Check className="h-4 w-4" /></Button>
                    </div>
                  ) : (
                    <div>
                      <div className="text-sm font-semibold">{r.name}</div>
                      <div className="text-xs text-muted-foreground">
                        ภ.ง.ด.{r.form} · ปี {r.taxYear} · {new Date(r.createdAt).toLocaleDateString("th-TH")} ·{" "}
                        {r.snapshot.result.payable > 0 ? `ต้องจ่าย ${baht(r.snapshot.result.payable)}` : r.snapshot.result.refund > 0 ? `ขอคืน ${baht(r.snapshot.result.refund)}` : "ไม่ต้องจ่าย"}
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-1">
                    {findings.some((f) => f.level === "warn") && <Badge variant="outline" className="text-amber-700">มีจุดต้องเช็ก</Badge>}
                    <Button type="button" size="sm" onClick={() => review(r)} data-testid="draft-review"><Bot className="mr-1 h-4 w-4" /> ให้ AI ตรวจ</Button>
                    <Button type="button" size="sm" variant="outline" aria-label="เปลี่ยนชื่อ" onClick={() => { setEditing(r.id); setEditName(r.name); }}><Pencil className="h-4 w-4" /></Button>
                    <Button type="button" size="sm" variant="outline" aria-label="ลบแบบ" onClick={() => remove(r)} data-testid="draft-delete"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
                <button type="button" className="mt-2 text-xs underline" onClick={() => setOpenId(open ? null : r.id)}>
                  {open ? "ซ่อน" : "ดู"}ผลตรวจเบื้องต้น ({findings.length})
                </button>
                {open && (
                  <ul className="mt-2 space-y-1 text-xs">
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
      </CardContent>
    </Card>
  );
}