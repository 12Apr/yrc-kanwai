"use client";

import { useMemo } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useData } from "@/lib/data-context";
import { ytdTotals } from "@/lib/tax/estimate";
import { cn, num } from "@/lib/utils";

type Item = { id: string; group: string; title: string; detail?: string; show: boolean };

const GROUPS = ["เลือกแบบและเตรียมระบบ", "เอกสารรายได้", "เอกสารลดหย่อน (เฉพาะที่เกี่ยวกับคุณ)", "ก่อนกดยื่น"];

export default function ChecklistPage() {
  const { profile, txs, saveProfile } = useData();
  const year = new Date().getFullYear();
  const ytd = useMemo(() => ytdTotals(txs, year), [txs, year]);

  const has = (t: string) => profile.sources.includes(t as never);
  const onlySalary = profile.sources.length > 0 && profile.sources.every((s) => s === "salary");
  const needs94 = has("selling") || has("rent"); // เงินได้ประเภท 5 (ค่าเช่า) และ 8 (ธุรกิจ)

  const items: Item[] = [
    {
      id: "form",
      group: GROUPS[0],
      title: onlySalary ? "ใช้แบบ ภ.ง.ด. 91 (มีเงินเดือนอย่างเดียว)" : "ใช้แบบ ภ.ง.ด. 90 (มีรายได้หลายทางหรือรายได้นอกเหนือจากเงินเดือน)",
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
    { id: "summary", group: GROUPS[1], title: "สรุปรายรับ-รายจ่ายทั้งปี", detail: "ใช้หน้า \"คำนวณภาษี\" กด \"ดึงจากที่จดไว้\" ได้", show: has("freelance") || has("selling") },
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
  const done = visible.filter((i) => profile.checklist[i.id]).length;
  const pct = visible.length ? (done / visible.length) * 100 : 0;

  const toggle = (id: string) =>
    saveProfile({ ...profile, checklist: { ...profile.checklist, [id]: !profile.checklist[id] } });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">เตรียมตัวยื่นภาษี</h1>
        <p className="text-sm text-muted-foreground">รายการปรับตามข้อมูลที่ตอบไว้ตอน Onboarding ติ๊กเก็บสถานะได้</p>
      </div>

      <Card>
        <CardContent className="space-y-2 p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold">เตรียมแล้ว {done} จาก {visible.length} ข้อ</span>
            <span>{Math.round(pct)}%</span>
          </div>
          <Progress value={pct} />
        </CardContent>
      </Card>

      {GROUPS.map((g) => {
        const list = visible.filter((i) => i.group === g);
        if (!list.length) return null;
        return (
          <Card key={g}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">{g}</CardTitle>
              {g === GROUPS[1] && <CardDescription>หลักฐานรายได้ที่ต้องใช้กรอกในแบบ</CardDescription>}
            </CardHeader>
            <CardContent className="p-0">
              <ul className="divide-y">
                {list.map((i) => {
                  const on = !!profile.checklist[i.id];
                  return (
                    <li key={i.id}>
                      <label className="flex cursor-pointer items-start gap-3 px-5 py-3">
                        <input type="checkbox" checked={on} onChange={() => toggle(i.id)} className="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--primary))]" />
                        <span className="text-sm">
                          <span className={cn("font-semibold", on && "text-muted-foreground line-through")}>{i.title}</span>
                          {i.id === "p94" && <Badge variant="warm" className="ml-2">สำคัญ</Badge>}
                          {i.detail && <span className="mt-0.5 block text-xs text-muted-foreground">{i.detail}</span>}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        );
      })}

      <div className="flex gap-2 rounded-md bg-warm-soft p-3 text-xs text-warm">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          รายการนี้รวบรวมจากข้อมูลทั่วไปของกรมสรรพากรและสื่อ เพดานประกันสังคมและกติกา e-Donation ตรวจกับแหล่งทางการแล้ว แต่กำหนดวันยื่นปี 2570 เพดานลดหย่อนอื่น และมาตรการพิเศษของปีภาษี 2569 ยังต้องตรวจกับ{" "}
          <Link href="https://www.rd.go.th" className="underline">rd.go.th</Link> ก่อนยื่นจริง
        </p>
      </div>
    </div>
  );
}