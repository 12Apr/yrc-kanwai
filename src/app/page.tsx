"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, PiggyBank, CalendarDays, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { QuickAdd } from "@/components/quick-add";
import { useData } from "@/lib/data-context";
import { dataConfidence, estimateYear, monthSummary, todayStr, weekSummary } from "@/lib/tax/estimate";
import { baht, num, thDate } from "@/lib/utils";

export default function Dashboard() {
  const { txs, profile, saveProfile, loadDemo } = useData();
  const today = useMemo(() => new Date(), []);
  const month = todayStr(today).slice(0, 7);

  const est = useMemo(() => estimateYear(txs, profile, today), [txs, profile, today]);
  const m = useMemo(() => monthSummary(txs, est, month), [txs, est, month]);
  const conf = useMemo(() => dataConfidence(txs, today), [txs, today]);
  const week = useMemo(() => weekSummary(txs, today), [txs, today]);

  const low = Math.round(est.low.payable);
  const high = Math.round(est.high.payable);
  const bucketPct = est.bucketTarget > 0 ? (profile.taxBucket / est.bucketTarget) * 100 : 0;
  const bucketGap = Math.max(0, est.bucketTarget - profile.taxBucket);

  const confLabel = conf.pct >= 70 ? "ข้อมูลค่อนข้างครบ" : conf.pct >= 40 ? "ข้อมูลยังไม่ครบ" : "ข้อมูลน้อย ตัวเลขอาจคลาดเคลื่อนมาก";

  return (
    <div className="space-y-4">
      {txs.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 p-6 text-center">
            <p className="text-sm text-muted-foreground">ยังไม่มีรายการ เริ่มจดด้านล่าง หรือดูตัวอย่างข้อมูลสมมติของฟรีแลนซ์</p>
            <Button variant="secondary" onClick={loadDemo}>โหลดข้อมูลตัวอย่าง</Button>
          </CardContent>
        </Card>
      )}

      {/* ตัวเลขหลัก */}
      <Card className="border-primary/30 bg-gradient-to-br from-secondary to-card">
        <CardHeader className="pb-2">
          <CardDescription>เงินที่ใช้ได้จริง · เดือนนี้</CardDescription>
          <p className={`text-4xl font-bold tracking-tight ${m.usable < 0 ? "text-destructive" : "text-primary"}`} data-testid="usable">
            {baht(m.usable)}
          </p>
        </CardHeader>
        <CardContent>
          <dl className="divide-y rounded-md border bg-card text-sm">
            <Row label="เงินเข้า (รับจริงหลังหัก ณ ที่จ่าย)" value={`+${num(m.cashIn)}`} />
            <Row label="รายจ่าย" value={`−${num(m.expense)}`} />
            <Row label="กันภาษีเข้าถังสำรอง (ประมาณ)" value={`−${num(m.reserve)}`} accent />
          </dl>
          {m.nonTaxableIn > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              เงินเข้า {num(m.nonTaxableIn)} บาทเดือนนี้ไม่นับเป็นรายได้ภาษี (เช่น เงินจากครอบครัว) จึงไม่ถูกนำไปคิดภาษี
            </p>
          )}
        </CardContent>
      </Card>

      {(est.openingSource === "missing" || est.openingSource === "assumed") && (
        <OpeningCard
          source={est.openingSource}
          assumed={est.opening}
          firstDate={est.firstDate}
          onSave={(v) => saveProfile({ ...profile, openingIncome: v })}
        />
      )}

      <QuickAdd />

      {/* ความมั่นใจของข้อมูล */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <ShieldCheck className="h-4 w-4 text-primary" /> ความมั่นใจของข้อมูล
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span>
              จดแล้ว {conf.loggedDays} จาก {conf.elapsed} วันของเดือนนี้
            </span>
            <span className="font-semibold">{conf.pct}%</span>
          </div>
          <Progress value={conf.pct} indicatorClassName={conf.pct < 40 ? "bg-warm" : "bg-primary"} />
          <p className="text-xs text-muted-foreground">{confLabel}</p>
          {est.unknownCount > 0 && (
            <Link href="/transactions?filter=unknown" className="flex items-center gap-2 rounded-md bg-warm-soft p-2.5 text-sm font-semibold text-warm">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              มี {est.unknownCount} รายการรอยืนยันประเภท (ระบบกันภาษีเผื่อไว้ก่อน)
              <ArrowRight className="ml-auto h-4 w-4" />
            </Link>
          )}
        </CardContent>
      </Card>

      {/* ภาษี + ถังสำรอง */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <PiggyBank className="h-4 w-4 text-primary" /> ประมาณภาษีปีนี้ (ปีภาษี {profile.taxYear})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <p className="text-2xl font-bold" data-testid="taxrange">
              {est.ytdTaxable > 0 ? `${num(low)} – ${num(high)} บาท` : "ยังไม่มีรายได้ที่นับภาษี"}
            </p>
            <p className="text-xs text-muted-foreground">
              ประมาณการจากรายได้ที่จดไว้ถึงวันนี้ แล้วคาดการณ์ทั้งปี (±15%) ไม่ใช่คำปรึกษาภาษี
              {est.ytdWithheld > 0 && ` · หักภาษี ณ ที่จ่ายที่จดไว้แล้ว ${num(est.ytdWithheld)} บาท`}
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold">ถังสำรองภาษี</span>
              <span>
                {num(profile.taxBucket)} / {num(est.bucketTarget)} บาท
              </span>
            </div>
            <Progress value={bucketPct} />
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                {bucketGap > 0 ? `ควรกันเพิ่มอีก ${num(bucketGap)} บาท (กันตามค่าสูงของช่วง)` : "กันครบตามเป้าถึงวันนี้แล้ว"}
              </p>
              {bucketGap > 0 && (
                <Button size="sm" variant="secondary" onClick={() => saveProfile({ ...profile, taxBucket: profile.taxBucket + bucketGap })}>
                  กันเข้าถัง {num(bucketGap)}
                </Button>
              )}
            </div>
          </div>

          <Button asChild variant="outline" className="w-full">
            <Link href="/calculator">
              ไปหน้าคำนวณภาษี <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      {/* สรุปสัปดาห์ */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <CalendarDays className="h-4 w-4 text-primary" /> สรุป 7 วันล่าสุด
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm">
          เงินเข้า <b>{num(week.income)}</b> · จ่ายไป <b>{num(week.expense)}</b> บาท · เดือนนี้ใช้ได้จริงเหลือ <b>{baht(m.usable)}</b>
          <p className="mt-1 text-xs text-muted-foreground">ในแอปจริงจะส่งสรุปนี้เป็นการแจ้งเตือนสัปดาห์ละครั้ง</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">รายการล่าสุด</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y text-sm">
            {txs.slice(0, 5).map((t) => (
              <li key={t.id} className="flex items-center justify-between py-2">
                <div>
                  <p className="font-semibold">{t.note || t.category}</p>
                  <p className="text-xs text-muted-foreground">
                    {thDate(t.date)} · {t.category}
                    {t.kind === "income" && t.incomeType === "unknown" && <Badge variant="warm" className="ml-1">รอยืนยัน</Badge>}
                  </p>
                </div>
                <span className={t.kind === "income" ? "font-semibold text-primary" : ""}>
                  {t.kind === "income" ? "+" : "−"}
                  {num(t.amount)}
                </span>
              </li>
            ))}
            {txs.length === 0 && <li className="py-4 text-center text-muted-foreground">ยังไม่มีรายการ</li>}
          </ul>
          {txs.length > 5 && (
            <Button asChild variant="ghost" size="sm" className="mt-2 w-full">
              <Link href="/transactions">ดูทั้งหมด</Link>
            </Button>
          )}
        </CardContent>
      </Card>

      <p className="px-2 text-center text-xs text-muted-foreground">
        ตัวเลขภาษีเป็นการประมาณการเพื่อวางแผน ไม่ใช่คำปรึกษาภาษี กฎภาษีในเดโมเป็นค่าตัวอย่าง ควรตรวจกับกรมสรรพากรก่อนใช้งานจริง
      </p>
    </div>
  );
}

function OpeningCard({ source, assumed, firstDate, onSave }: { source: "missing" | "assumed"; assumed: number; firstDate: string | null; onSave: (v: number) => void }) {
  const [v, setV] = useState("");
  return (
    <Card className="border-warm/40 bg-warm-soft">
      <CardContent className="space-y-2 p-4 text-sm">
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
      </CardContent>
    </Card>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex items-center justify-between px-3 py-2">
      <dt className={accent ? "text-warm" : "text-muted-foreground"}>{label}</dt>
      <dd className={`font-semibold ${accent ? "text-warm" : ""}`}>{value}</dd>
    </div>
  );
}