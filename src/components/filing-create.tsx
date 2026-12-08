"use client";

import { BouncingDots, PageLoading } from "@/components/ui/bouncing-dots";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, FilePlus2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/store";
import { MAX_FILINGS, type FilingSnapshot } from "@/lib/filing-snapshot";

const ERR: Record<string, string> = {
  "409": "สร้างไม่ได้: ชื่อซ้ำ หรือครบ 3 แบบแล้ว",
  "400": "ข้อมูลไม่ถูกต้อง",
};
const msgOf = (e: unknown) => {
  const m = String((e as Error)?.message ?? "");
  const code = m.match(/→ (\d+)/)?.[1];
  return (code && ERR[code]) || "สร้างไม่สำเร็จ ลองใหม่อีกครั้ง (ต้องเข้าสู่ระบบและตั้งค่าฐานข้อมูล)";
};

/** ปุ่มสร้างแบบยื่นภาษี: กดได้เมื่อ Checklist ครบและข้อมูลในแบบครบ แล้วพาไปหน้ารวมแบบ */
export function FilingCreate({
  snapshot,
  gaps,
  defaultName,
  checklistLeft,
}: {
  snapshot: FilingSnapshot | null;
  gaps: string[];
  defaultName: string;
  /** จำนวนข้อ Checklist ที่ยังไม่ติ๊ก (0 = ครบ) */
  checklistLeft: number;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [count, setCount] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ filings: unknown[] }>("/api/filings")
      .then((d) => setCount(d.filings.length))
      .catch(() => setCount(null));
  }, []);

  const full = (count ?? 0) >= MAX_FILINGS;
  const ready = checklistLeft === 0 && gaps.length === 0 && !!snapshot && !full;

  async function create() {
    if (!snapshot || !ready) return;
    setBusy(true);
    setErr("");
    try {
      await api("/api/filings", "POST", { name: (name.trim() || defaultName).slice(0, 40), snapshot });
      router.push("/filings");
    } catch (e) {
      setErr(msgOf(e));
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm" data-testid="filing-create">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
          <FilePlus2 className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-base font-semibold leading-tight">สร้างแบบยื่นภาษี</h2>
          <p className="text-xs text-muted-foreground">บันทึกตัวเลขเป็น "แบบ" แล้วให้น้องกันช่วยตรวจก่อนยื่นจริง (สูงสุด {MAX_FILINGS} แบบ)</p>
        </div>
      </div>

      {checklistLeft > 0 && (
        <p className="flex items-center gap-2 rounded-xl bg-warm-soft px-3 py-2 text-xs font-semibold text-warm" data-testid="draft-locked">
          <Lock className="h-4 w-4 shrink-0" aria-hidden /> ติ๊ก Checklist ให้ครบก่อนจึงจะสร้างแบบได้ (เหลือ {checklistLeft} ข้อ)
        </p>
      )}
      {checklistLeft === 0 && gaps.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900" data-testid="draft-gaps">
          <p className="mb-1 flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-4 w-4" aria-hidden /> ข้อมูลในแบบยังไม่ครบ
          </p>
          <ul className="list-disc pl-4">{gaps.map((g) => <li key={g}>{g}</li>)}</ul>
        </div>
      )}
      {full && (
        <p className="text-xs text-amber-700" data-testid="draft-limit">
          ครบ {MAX_FILINGS} แบบแล้ว ไปลบแบบเก่าที่ <Link href="/filings" className="font-semibold underline">หน้ารวมแบบ</Link> ก่อนจึงจะสร้างใหม่ได้
        </p>
      )}

      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={40}
        placeholder={`ชื่อแบบ เช่น ${defaultName}`}
        disabled={!ready}
        aria-label="ชื่อแบบ"
        className="h-11 rounded-xl"
        data-testid="draft-name"
      />
      <Button type="button" onClick={create} disabled={!ready || busy} className="h-12 w-full rounded-xl text-base" data-testid="draft-create">
        <FilePlus2 className="h-4 w-4" aria-hidden /> {busy ? <><BouncingDots className="text-primary-foreground" label="กำลังสร้าง" /> กำลังสร้าง</> : "สร้างแบบยื่นภาษี"}
      </Button>
      {err && <p className="text-xs text-destructive" role="alert">{err}</p>}
    </section>
  );
}