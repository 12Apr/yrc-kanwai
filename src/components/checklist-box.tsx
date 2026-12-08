"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronRight, X, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type CItem = { id: string; title: string; detail?: string; optional?: boolean; badge?: string };
export type CSection = { title?: string; items: CItem[] };

/** นับความคืบหน้า: ข้อที่เป็น "(ถ้ามี)" ไม่นับรวม */
export function checklistProgress(sections: CSection[], checked: Record<string, boolean>) {
  const required = sections.flatMap((s) => s.items).filter((i) => !i.optional);
  const done = required.filter((i) => checked[i.id]).length;
  return { total: required.length, done, complete: required.length > 0 && done === required.length };
}

/** กล่องเล็ก แตะแล้วเปิด popup ให้ติ๊ก Checklist */
export function ChecklistBox({
  testId,
  title,
  hint,
  icon: Icon,
  sections,
  checked,
  onToggle,
}: {
  testId: string;
  title: string;
  hint?: string;
  icon: LucideIcon;
  sections: CSection[];
  checked: Record<string, boolean>;
  onToggle: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const { total, done, complete } = checklistProgress(sections, checked);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid={`${testId}-btn`}
        className="flex w-full items-center gap-3 rounded-2xl border bg-card px-3 py-2.5 text-left shadow-sm transition hover:bg-accent"
      >
        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", complete ? "bg-primary text-primary-foreground" : "bg-secondary text-primary")}>
          {complete ? <CheckCircle2 className="h-5 w-5" aria-hidden /> : <Icon className="h-5 w-5" aria-hidden />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-tight">{title}</span>
          <span className={cn("block text-xs", complete ? "font-semibold text-primary" : "text-muted-foreground")}>
            {complete ? "ครบแล้ว" : "ยังไม่ครบ"} · เช็กแล้ว {done}/{total}
          </span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            data-testid={`${testId}-dialog`}
            className="flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl bg-background shadow-xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b px-4 py-3">
              <div>
                <h2 className="text-base font-bold">{title}</h2>
                {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="ปิด" className="rounded-md p-1 hover:bg-accent">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto">
              {sections.map((sec, si) => (
                <section key={sec.title ?? si}>
                  {sec.title && <h3 className="bg-muted/50 px-4 py-1.5 text-xs font-semibold text-muted-foreground">{sec.title}</h3>}
                  <ul className="divide-y">
                    {sec.items.map((i) => {
                      const on = !!checked[i.id];
                      return (
                        <li key={i.id}>
                          <label className="flex cursor-pointer items-start gap-3 px-4 py-2.5">
                            <input type="checkbox" checked={on} onChange={() => onToggle(i.id)} className="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--primary))]" />
                            <span className="text-sm">
                              <span className={cn("font-semibold", on && "text-muted-foreground line-through")}>{i.title}</span>
                              {i.badge && <Badge variant="warm" className="ml-2">{i.badge}</Badge>}
                              {i.detail && <span className="mt-0.5 block text-xs text-muted-foreground">{i.detail}</span>}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>

            <div className="space-y-2 border-t p-3">
              <div
                data-testid={`${testId}-status`}
                className={cn("flex items-center gap-2 rounded-xl p-2.5 text-sm font-semibold", complete ? "bg-primary/10 text-primary" : "bg-warm-soft text-warm")}
              >
                {complete ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                {complete ? "ครบแล้ว" : `ยังไม่ครบ (เหลือ ${total - done} ข้อ)`}
              </div>
              <button type="button" onClick={() => setOpen(false)} className="h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
                เสร็จแล้ว
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}