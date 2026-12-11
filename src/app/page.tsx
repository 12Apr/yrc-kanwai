"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Clock,
  Coffee,
  FileText,
  Receipt,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { QuickAdd } from "@/components/quick-add";
import { useData } from "@/lib/data-context";
import { estimateYear, monthSummary, todayStr, weekSummary } from "@/lib/tax/estimate";
import type { Tx } from "@/lib/types";
import { baht, cn, num, thDate } from "@/lib/utils";

function IconTile({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary", className)}>
      <Icon className="h-5 w-5" aria-hidden />
    </span>
  );
}

function txIcon(t: Tx): LucideIcon {
  if (t.kind === "income") return ArrowUpRight;
  if (/อาหาร|กาแฟ|ข้าว/.test(`${t.category} ${t.note ?? ""}`)) return Coffee;
  if (/บิล|สาธารณูปโภค|ไฟ|น้ำ|เน็ต/.test(`${t.category} ${t.note ?? ""}`)) return Zap;
  return Receipt;
}

export default function Dashboard() {
  const { txs, profile, saveProfile, loadDemo } = useData();
  const today = useMemo(() => new Date(), []);
  const month = todayStr(today).slice(0, 7);

  const est = useMemo(() => estimateYear(txs, profile, today), [txs, profile, today]);
  const m = useMemo(() => monthSummary(txs, est, month), [txs, est, month]);
  const week = useMemo(() => weekSummary(txs, today), [txs, today]);

  const low = Math.round(est.low.payable);
  const high = Math.round(est.high.payable);
  const bucketPct = est.bucketTarget > 0 ? (profile.taxBucket / est.bucketTarget) * 100 : 0;
  const bucketGap = Math.max(0, est.bucketTarget - profile.taxBucket);
  const monthLabel = today.toLocaleDateString("th-TH", { month: "long", year: "numeric" });

  return (
    <div className="space-y-4">
      <section className="space-y-2 pt-1">
        <p className="flex items-center gap-2 text-xs font-semibold text-primary">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden /> ภาพรวมการเงิน
        </p>
        <div className="flex items-center justify-between gap-2">
          <h1 className="min-w-0 whitespace-nowrap text-xl font-bold tracking-tight min-[400px]:text-3xl">สรุปเงินของคุณ</h1>
          <span className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border bg-card px-3 py-1.5 text-xs shadow-sm min-[400px]:px-3.5 min-[400px]:text-sm">
            <CalendarDays className="h-4 w-4 text-muted-foreground" aria-hidden /> {monthLabel}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">รู้ว่าใช้ได้เท่าไหร่ และควรกันไว้เท่าไหร่</p>
      </section>

      {txs.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card p-6 text-center">
          <p className="text-sm text-muted-foreground">ยังไม่มีรายการ เริ่มจดด้านล่าง หรือดูตัวอย่างข้อมูลสมมติของฟรีแลนซ์</p>
          <Button variant="secondary" onClick={loadDemo}>โหลดข้อมูลตัวอย่าง</Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:items-start">
      <div className="min-w-0 space-y-4 lg:col-span-2">
      <section data-tour="usable" className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#12755a] via-[#0e5a45] to-[#0a3f31] p-5 text-white shadow-lg">
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full border border-white/10" aria-hidden />
        <div className="pointer-events-none absolute -right-2 top-2 h-32 w-32 rounded-full border border-white/10" aria-hidden />
        <Wallet className="pointer-events-none absolute right-4 top-16 h-16 w-16 text-white/15" aria-hidden />

        <span className="relative inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold">
          <Wallet className="h-3.5 w-3.5" aria-hidden /> เงินที่ใช้ได้จริง · เดือนนี้
        </span>
        <p className="relative mt-4 flex items-baseline gap-2">
          <span className={cn("text-5xl font-bold tracking-tight", m.usable < 0 && "text-red-200")} data-testid="usable">
            {num(m.usable)}
          </span>
          <span className="text-lg text-white/80">บาท</span>
        </p>
        <p className="relative mt-1 text-sm text-white/75">หลังหักรายจ่ายและเงินสำรองภาษี</p>

        <dl className="relative mt-5 grid grid-cols-3 divide-x divide-white/10 rounded-2xl bg-black/20 py-3 text-sm">
          <Stat label="เงินเข้าจริง" value={`+${num(m.cashIn)}`} tone="text-emerald-200" />
          <Stat label="รายจ่าย" value={`${m.expense > 0 ? "−" : ""}${num(m.expense)}`} />
          <Stat label="สำรองภาษี" value={`${m.reserve > 0 ? "−" : ""}${num(m.reserve)}`} tone="text-amber-200" />
        </dl>
        {m.nonTaxableIn > 0 && (
          <p className="relative mt-2 text-xs text-white/70">
            เงินเข้า {num(m.nonTaxableIn)} บาทเดือนนี้ไม่นับเป็นรายได้ภาษี (เช่น เงินจากครอบครัว)
          </p>
        )}
      </section>

      {(est.openingSource === "missing" || est.openingSource === "assumed") && (
        <OpeningCard
          source={est.openingSource}
          assumed={est.opening}
          firstDate={est.firstDate}
          onSave={(v) => saveProfile({ ...profile, openingIncome: v })}
        />
      )}

      <div data-tour="quick-add">
        <QuickAdd />
      </div>
      </div>

      <div className="min-w-0 space-y-4">
      {est.unknownCount > 0 && (
        <Link
          href="/transactions?filter=unknown"
          className="flex items-center gap-2 rounded-2xl bg-warm-soft px-4 py-3 text-sm font-semibold text-warm"
        >
          <Clock className="h-4 w-4 shrink-0" aria-hidden />
          มี {est.unknownCount} รายการรอยืนยันประเภท
          <ArrowRight className="ml-auto h-4 w-4" aria-hidden />
        </Link>
      )}

      <section className="rounded-2xl border bg-card p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <IconTile icon={CalendarDays} />
          <h2 className="text-base font-semibold">สรุป 7 วันล่าสุด</h2>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl bg-secondary px-3 py-2.5">
            <dt className="text-xs text-muted-foreground">เงินเข้า</dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums text-primary">+{num(week.income)}</dd>
          </div>
          <div className="rounded-xl bg-muted px-3 py-2.5">
            <dt className="text-xs text-muted-foreground">จ่ายไป</dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums">{week.expense > 0 ? "−" : ""}{num(week.expense)}</dd>
          </div>
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">
          เดือนนี้ใช้ได้จริงเหลือ <b className="text-foreground">{baht(m.usable)}</b>
        </p>
      </section>

      <section data-tour="tax" className="rounded-2xl border bg-card p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <IconTile icon={FileText} />
          <div>
            <h2 className="text-base font-semibold leading-tight">ประมาณภาษีปีนี้</h2>
            <p className="text-xs text-muted-foreground">ปีภาษี {profile.taxYear} · คำนวณจากรายการที่จด</p>
          </div>
        </div>
        <p className="mt-3 text-3xl font-bold text-primary" data-testid="taxrange">
          {est.ytdTaxable > 0 ? (
            <>
              {num(low)} – {num(high)} <span className="text-lg font-semibold">บาท</span>
            </>
          ) : (
            <>
              0 <span className="text-lg font-semibold">บาท</span>
            </>
          )}
        </p>
        {est.ytdTaxable > 0 && (
          <p className="mt-1 text-xs text-muted-foreground">
            ประมาณการทั้งปี (±15%) ไม่ใช่คำปรึกษาภาษี
            {est.ytdWithheld > 0 && ` · หักภาษี ณ ที่จ่ายที่จดไว้แล้ว ${num(est.ytdWithheld)} บาท`}
          </p>
        )}

        {est.ytdTaxable > 0 && (
          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold">ถังสำรองภาษี</span>
              <span className="text-muted-foreground">
                {num(profile.taxBucket)} / {num(est.bucketTarget)} บาท
              </span>
            </div>
            <Progress value={bucketPct} />
            {bucketGap > 0 && (
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">ควรกันเพิ่มอีก {num(bucketGap)} บาท</p>
                <Button size="sm" variant="secondary" onClick={() => saveProfile({ ...profile, taxBucket: profile.taxBucket + bucketGap })}>
                  กันเข้าถัง {num(bucketGap)}
                </Button>
              </div>
            )}
          </div>
        )}

        <Link href="/checklist" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary">
          ดูรายละเอียดการเตรียมยื่น <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </section>

      <section className="rounded-2xl border bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">รายการล่าสุด</h2>
          <Link href="/transactions" className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
            ดูทั้งหมด <ArrowUpRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        <ul className="mt-2 divide-y">
          {txs.slice(0, 5).map((t) => {
            const Icon = txIcon(t);
            return (
              <li key={t.id} className="flex items-center gap-3 py-3">
                <IconTile icon={Icon} className="bg-muted text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{t.note || t.category}</p>
                  <p className="text-xs text-muted-foreground">
                    {thDate(t.date)} · {t.category}
                    {t.kind === "income" && t.incomeType === "unknown" && <span className="ml-1 font-semibold text-warm">· รอยืนยัน</span>}
                  </p>
                </div>
                <span className={cn("font-bold tabular-nums", t.kind === "income" ? "text-primary" : "text-foreground")}>
                  {t.kind === "income" ? "+" : "−"}
                  {num(t.amount)}
                </span>
              </li>
            );
          })}
          {txs.length === 0 && <li className="py-4 text-center text-sm text-muted-foreground">ยังไม่มีรายการ</li>}
        </ul>
      </section>
      </div>
      </div>

      <p className="px-2 pb-2 text-center text-xs text-muted-foreground">
        Kanwai เป็นเพียงระบบช่วยวางแผนภาษีทั้งนี้ผู้ใช้งานควรใช้วิจารณญาณและปรึกษาผู้เชี่ยวชาญร่วมด้วย
      </p>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="px-3 text-center first:text-left last:text-right">
      <dt className="text-xs text-white/70">{label}</dt>
      <dd className={cn("mt-0.5 text-base font-bold tabular-nums", tone)}>{value}</dd>
    </div>
  );
}

function OpeningCard({ source, assumed, firstDate, onSave }: { source: "missing" | "assumed"; assumed: number; firstDate: string | null; onSave: (v: number) => void }) {
  const [v, setV] = useState("");
  return (
    <div className="space-y-2 rounded-2xl border border-warm/40 bg-warm-soft p-4 text-sm">
      <p className="font-semibold text-warm">
        {source === "missing"
          ? `ข้อมูลเริ่มตั้งแต่ ${firstDate ? thDate(firstDate) : "เร็วๆ นี้"} ยังไม่รู้รายได้ก่อนหน้า ภาษีอาจต่ำกว่าจริง`
          : `ใช้รายได้ต่อเดือนจาก Onboarding ประมาณช่วงก่อนเริ่มจด (≈ ${num(assumed)} บาท)`}
      </p>
      <p className="text-xs text-muted-foreground">ใส่รายได้ปีนี้ก่อนเริ่มใช้แอป (ประมาณ) เพื่อให้ประมาณภาษีแม่นขึ้น</p>
      <div className="flex gap-2">
        <Input inputMode="numeric" value={v} onChange={(e) => setV(e.target.value)} placeholder="เช่น 250000 (ใส่ 0 ถ้าไม่มี)" aria-label="รายได้ก่อนเริ่มจด" />
        <Button disabled={v === ""} onClick={() => onSave(Math.max(0, parseFloat(v.replace(/,/g, "")) || 0))}>บันทึก</Button>
      </div>
    </div>
  );
}