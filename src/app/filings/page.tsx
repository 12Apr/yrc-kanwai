"use client";

import { FilingDrafts } from "@/components/filing-drafts";

export default function FilingsPage() {
  return (
    <div className="space-y-4">
      <section className="space-y-2 pt-1" data-tour="filings-head">
        <h1 className="text-3xl font-bold tracking-tight">แบบยื่นภาษีของฉัน</h1>
        <p className="text-sm text-muted-foreground">แบบที่สร้างไว้ เรียงแบบล่าสุดไว้บนสุด ให้น้องกันช่วยตรวจก่อนยื่นจริงได้</p>
      </section>
      <FilingDrafts />
    </div>
  );
}