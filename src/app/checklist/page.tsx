"use client";

import { useMemo } from "react";
import Link from "next/link";
import { AlertTriangle, FileText, ListChecks, Rocket } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ChecklistBox, checklistProgress, type CItem, type CSection } from "@/components/checklist-box";
import { FilingPlanner } from "@/components/filing-planner";
import { FilingCreate } from "@/components/filing-create";
import { useData } from "@/lib/data-context";
import { ytdTotals } from "@/lib/tax/estimate";
import { num } from "@/lib/utils";

type Item = { id: string; group: string; title: string; detail?: string; show: boolean };

const isOptional = (title: string) => title.includes("(ถ้ามี)");

const GROUPS = ["เลือกแบบและเตรียมระบบ", "เอกสารรายได้", "เอกสารลดหย่อน (เฉพาะที่เกี่ยวกับคุณ)", "ก่อนกดยื่น"];

export default function ChecklistPage() {
  const { profile, txs, saveProfile } = useData();
  const year = new Date().getFullYear();
  const ytd = useMemo(() => ytdTotals(txs, year), [txs, year]);

  const has = (t: string) => profile.sources.includes(t as never);
  const onlySalary = profile.sources.length > 0 && profile.sources.every((s) => s === "salary");
  const needs94 = has("selling") || has("rent");

  const items: Item[] = [
    {
      id: "form",
      group: GROUPS[0],
      title: profile.filing?.form
        ? `ยื่นแบบ ภ.ง.ด. ${profile.filing.form} (เลือกไว้ที่หัวข้อวางแผนยื่นแบบด้านล่าง)`
        : onlySalary ? "ใช้แบบ ภ.ง.ด. 91 (มีเงินเดือนอย่างเดียว)" : "ใช้แบบ ภ.ง.ด. 90 (มีรายได้หลายทางหรือรายได้นอกเหนือจากเงินเดือน)",
      detail: "ดาวน์โหลดแบบจาก rd.go.th หรือกรอกผ่าน e-Filing",
      show: true,
    },
    { id: "efiling", group: GROUPS[0], title: "เตรียมบัญชี e-Filing บนเว็บกรมสรรพากร", detail: "ครั้งแรกต้องสมัครใช้บริการก่อน ควรสมัครล่วงหน้า", show: true },
    {
      id: "p94",
      group: GROUPS[0],
      title: "เช็กว่าต้องยื่น ภ.ง.ด. 94 (ภาษีครึ่งปี) หรือไม่",
      detail: "ผู้มีเงินได้ประเภทค่าเช่า/ธุรกิจ (ม.40(5)–(8)) ต้องยื่นครึ่งปีช่วง ก.ค.–ก.ย. ของปีภาษีนั้น ถ้ายังไม่เคยยื่นสำหรับครึ่งปีแรกของ 2569 ให้สอบถามสรรพากร (แอปนี้ยังไม่รองรับการคำนวณ ภ.ง.ด. 94)",
      show: needs94,
    },
    {
      id: "w50",
      group: GROUPS[1],
      title: "รวบรวมใบ 50 ทวิ ทุกใบ",
      detail: ytd.withheld > 0 ? `ในแอปจดภาษีที่ถูกหัก ณ ที่จ่ายไว้ ${num(ytd.withheld)} บาท ให้ตรวจว่าตรงกับยอดรวมในใบ 50 ทวิ` : "ขอจากนายจ้างหรือลูกค้าที่หักภาษีไว้",
      show: true,
    },
    { id: "summary", group: GROUPS[1], title: "สรุปรายรับ-รายจ่ายทั้งปี", detail: "กด \"ดึงจากที่จดไว้\" ในหัวข้อวางแผนยื่นแบบได้", show: has("freelance") || has("selling") },
    { id: "cost", group: GROUPS[1], title: "หลักฐานต้นทุน (ถ้าเลือกหักตามจริง)", detail: "ใบเสร็จ/ใบกำกับภาษีของค่าใช้จ่ายที่เกี่ยวกับการขาย", show: has("selling") && profile.sellingExpenseMode === "actual" },
    { id: "interest", group: GROUPS[1], title: "หนังสือรับรองดอกเบี้ย/เงินปันผล", detail: "ขอจากธนาคารหรือบริษัทที่จ่ายให้", show: has("interest") },
    { id: "rent", group: GROUPS[1], title: "สัญญาเช่าและสรุปค่าเช่าที่ได้รับ", show: has("rent") },
    { id: "marriage", group: GROUPS[2], title: "ทะเบียนสมรส (ลดหย่อนคู่สมรส)", show: profile.marital === "married" && profile.spouseNoIncome },
    { id: "kids", group: GROUPS[2], title: "เอกสารรับรองบุตร", detail: "หลักฐานตามที่กรมสรรพากรกำหนดสำหรับบุตรแต่ละคน", show: profile.children > 0 },
    { id: "parents", group: GROUPS[2], title: "แบบ ล.ย.03 (อุปการะบิดามารดา)", show: profile.parents > 0 },
    { id: "disabled", group: GROUPS[2], title: "แบบ ล.ย.04 / ล.ย.04-1 (ดูแลผู้พิการ)", show: profile.disabledCare > 0 },
    { id: "sso", group: GROUPS[2], title: "ยอดเงินสมทบประกันสังคม", detail: "ดูได้จากใบ 50 ทวิ หรือหนังสือรับรองประกันสังคม ปี 2569 ม.33 เพดานค่าจ้างเป็น 17,500 บาท จ่ายสูงสุด 875 บาท/เดือน (10,500 บาท/ปี)", show: profile.socialSecurity > 0 },
    { id: "life", group: GROUPS[2], title: "แจ้งความประสงค์ใช้สิทธิลดหย่อนเบี้ยประกัน", detail: "ประกันชีวิต/สุขภาพส่วนใหญ่ไม่ต้องยื่นเอกสารเอง แต่ต้องแจ้งความประสงค์ใช้สิทธิกับบริษัทหรือตัวแทน", show: profile.lifeInsurance > 0 },
    { id: "funds", group: GROUPS[2], title: "หนังสือรับรองการซื้อ SSF / RMF / ThaiESG (ถ้ามี)", show: true },
    { id: "home", group: GROUPS[2], title: "หนังสือรับรองดอกเบี้ยเงินกู้ซื้อที่อยู่อาศัย (ถ้ามี)", show: true },
    { id: "donate", group: GROUPS[2], title: "หลักฐานการบริจาค (ถ้ามี)", detail: "ตั้งแต่ 1 ม.ค. 2569 กรมสรรพากรให้บริจาคแก่วัด มูลนิธิ สมาคม ผ่านระบบ e-Donation เท่านั้นจึงใช้สิทธิลดหย่อนได้ ตรวจว่ายอดและเลขบัตร 13 หลักของคุณขึ้นในระบบ ส่วนบริจาคตรงให้โรงพยาบาลหรือสถานศึกษาบางแห่งยังต้องเก็บใบเสร็จ", show: true },
    { id: "measures", group: GROUPS[2], title: "ตรวจมาตรการลดหย่อนพิเศษของปีนี้ (เช่น Easy E-Receipt, Solar Rooftop)", detail: "มาตรการแต่ละปีไม่เหมือนกัน และบางมาตรการของปี 2569 ยังไม่เห็นประกาศยืนยัน ตรวจที่ rd.go.th ก่อนเก็บใบเสร็จ", show: true },
    { id: "consent", group: GROUPS[0], title: "ตรวจการแจ้งความยินยอมส่งข้อมูลเข้ากรมสรรพากร", detail: "เบี้ยประกัน ดอกเบี้ยบ้าน กองทุน RMF/ThaiESG ต้องแจ้งความประสงค์กับผู้ให้บริการไว้ จึงจะขึ้นใน D-MyTax โดยอัตโนมัติ", show: true },
    { id: "refund", group: GROUPS[0], title: "ผูกบัญชีพร้อมเพย์ด้วยเลขบัตรประชาชน 13 หลัก", detail: "เพื่อรับเงินคืนภาษีได้เร็วที่สุด ตรวจชื่อธนาคารที่ผูกไว้ใน D-MyTax ได้", show: true },
    { id: "timing", group: GROUPS[3], title: "ยื่นเมื่อข้อมูลจากนายจ้างและธนาคารครบ", detail: "ปีภาษี 2569 ยื่นปี 2570: แบบกระดาษปกติถึง 31 มี.ค. 2570 ส่วนออนไลน์มักขยายถึงราว 8 เม.ย. (ยังรอประกาศปี 2570) ช่วงกลาง ก.พ. ถึงกลาง มี.ค. ข้อมูลมักครบ", show: true },
    { id: "verify", group: GROUPS[3], title: "ตรวจตัวเลขเองกับเอกสารจริงทุกช่อง", detail: "ตัวเลขในแอปเป็นการประมาณการ การแจ้งข้อมูลเท็จมีโทษตามกฎหมาย แก้หลังยื่นอาจต้องรอพิจารณาใหม่", show: true },
    { id: "scam", group: GROUPS[3], title: "ระวังอีเมล/SMS แอบอ้างสรรพากร", detail: "ตรวจสอบได้ที่เว็บ rd.go.th หรือสายด่วน 1161 ไม่กดลิงก์ที่ไม่แน่ใจ", show: true },
  ];

  const visible = items.filter((i) => i.show);
  const toC = (i: Item): CItem => ({ id: i.id, title: i.title, detail: i.detail, optional: isOptional(i.title), badge: i.id === "p94" ? "สำคัญ" : undefined });
  const sec = (g: string): CSection => ({ title: g, items: visible.filter((i) => i.group === g).map(toC) });

  const prepSections: CSection[] = [{ items: sec(GROUPS[0]).items }];
  const docSections = [sec(GROUPS[1]), sec(GROUPS[2])].filter((x) => x.items.length);
  const beforeSections: CSection[] = [{ items: sec(GROUPS[3]).items }];

  const checked = profile.checklist;
  const pp = checklistProgress(prepSections, checked);
  const dp = checklistProgress(docSections, checked);
  const bp = checklistProgress(beforeSections, checked);
  const total = pp.total + dp.total + bp.total;
  const done = pp.done + dp.done + bp.done;
  const left = total - done;
  const pct = total ? (done / total) * 100 : 0;

  const toggle = (id: string) => saveProfile({ ...profile, checklist: { ...profile.checklist, [id]: !profile.checklist[id] } });

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-xl font-bold">เตรียมตัวยื่นภาษี</h1>
        <p className="text-sm text-muted-foreground">ติ๊ก Checklist ให้ครบ แล้วสร้างแบบยื่นภาษีได้ที่ท้ายหน้า</p>
      </div>

      <Card className="rounded-2xl" data-testid="prep-progress" data-tour="prep-progress">
        <CardContent className="space-y-2 p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold">{left === 0 ? "Checklist ครบแล้ว" : `เหลืออีก ${left} ข้อ`}</span>
            <span className="text-muted-foreground">{done}/{total} · {Math.round(pct)}%</span>
          </div>
          <Progress value={pct} />
          <Link href="/filings" className="inline-block pt-1 text-xs font-semibold text-primary">← กลับไปแบบยื่นภาษีของฉัน</Link>
        </CardContent>
      </Card>

      <div data-tour="prep-box"><ChecklistBox testId="prep-checklist" title="เลือกแบบและเตรียมระบบ" hint="แบบที่ใช้ บัญชี e-Filing และการตั้งค่าก่อนยื่น" icon={ListChecks} sections={prepSections} checked={checked} onToggle={toggle} /></div>

      <FilingPlanner
        after={(ctx) => (
          <>
            <div data-tour="doc-box"><ChecklistBox testId="doc-checklist" title="Checklist เอกสารสำคัญ" hint="ข้อที่เขียนว่า (ถ้ามี) ไม่นับรวมในการตรวจความครบ" icon={FileText} sections={docSections} checked={checked} onToggle={toggle} /></div>
            <ChecklistBox testId="before-checklist" title="ก่อนกดยื่น" hint="ตรวจให้ครบก่อนยื่นจริง" icon={Rocket} sections={beforeSections} checked={checked} onToggle={toggle} />

            <div className="flex gap-2 rounded-xl bg-warm-soft p-3 text-xs text-warm">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                รายการนี้รวบรวมจากข้อมูลทั่วไปของกรมสรรพากรและสื่อ เพดานประกันสังคมและกติกา e-Donation ตรวจกับแหล่งทางการแล้ว แต่กำหนดวันยื่นปี 2570 เพดานลดหย่อนอื่น และมาตรการพิเศษของปีภาษี 2569 ยังต้องตรวจกับ{" "}
                <Link href="https://www.rd.go.th" className="underline">rd.go.th</Link> ก่อนยื่นจริง
              </p>
            </div>

            <FilingCreate snapshot={ctx.snapshot} gaps={ctx.gaps} defaultName={ctx.defaultName} checklistLeft={left} />
          </>
        )}
      />
    </div>
  );
}