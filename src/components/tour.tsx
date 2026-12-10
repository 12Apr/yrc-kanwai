"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TOUR, type TourStep } from "@/lib/tour-steps";

const KEY = "kanwai-tour-v1";
export const TOUR_RESTART = "kanwai:tour-restart";

type Saved = { ended: boolean; seen: string[] };
type Box = { top: number; left: number; width: number; height: number };

function read(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "");
    return { ended: !!v.ended, seen: Array.isArray(v.seen) ? v.seen : [] };
  } catch {
    return { ended: false, seen: [] };
  }
}

function write(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}

function findTarget(sel: string): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>(sel));
  return (
    all.find((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }) ?? null
  );
}

function available(s: TourStep): boolean {
  return !s.target || !s.optional || !!findTarget(s.target);
}

export function restartTour() {
  window.dispatchEvent(new Event(TOUR_RESTART));
}

export function Tour() {
  const path = usePathname();
  const pathRef = useRef(path);
  const nextRef = useRef<HTMLButtonElement>(null);
  const [steps, setSteps] = useState<TourStep[]>([]);
  const [index, setIndex] = useState(0);
  const [active, setActive] = useState(false);
  const [box, setBox] = useState<Box | null>(null);
  const [vp, setVp] = useState({ w: 0, h: 0 });

  pathRef.current = path;

  const begin = useCallback((p: string) => {
    const all = TOUR[p];
    if (!all) return;
    const first = all.findIndex(available);
    if (first < 0) return;
    setSteps(all);
    setIndex(first);
    setActive(true);
  }, []);

  useEffect(() => {
    setActive(false);
    if (!TOUR[path]) return;
    const saved = read();
    if (saved.ended || saved.seen.includes(path)) return;
    const t = setTimeout(() => begin(path), 700);
    return () => clearTimeout(t);
  }, [path, begin]);

  useEffect(() => {
    const onRestart = () => {
      write({ ended: false, seen: [] });
      begin(pathRef.current);
    };
    window.addEventListener(TOUR_RESTART, onRestart);
    return () => window.removeEventListener(TOUR_RESTART, onRestart);
  }, [begin]);

  const endAll = useCallback(() => {
    const s = read();
    write({ ...s, ended: true });
    setActive(false);
  }, []);

  const finishPage = useCallback(() => {
    const s = read();
    write({ ...s, seen: Array.from(new Set([...s.seen, pathRef.current])) });
    setActive(false);
  }, []);

  const step = active ? steps[index] : undefined;

  useEffect(() => {
    if (!step) {
      setBox(null);
      return;
    }
    const el = step.target ? findTarget(step.target) : null;
    if (!el) {
      setBox(null);
      return;
    }
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    const measure = () => {
      const r = el.getBoundingClientRect();
      setBox({ top: r.top, left: r.left, width: r.width, height: r.height });
      setVp({ w: window.innerWidth, h: window.innerHeight });
    };
    measure();
    const timers = [setTimeout(measure, 200), setTimeout(measure, 500)];
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
    };
  }, [step]);

  useEffect(() => {
    if (!active) return;
    nextRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") endAll();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, index, endAll]);

  if (!active || !step) return null;

  const shown = steps.filter(available);
  const position = Math.max(0, shown.indexOf(step)) + 1;
  const nextIndex = steps.findIndex((s, i) => i > index && available(s));
  const prevIndex = steps.map((s, i) => (i < index && available(s) ? i : -1)).filter((i) => i >= 0).pop() ?? -1;
  const last = nextIndex < 0;
  const width = Math.min(384, Math.max(280, vp.w - 32));
  const pad = 8;
  const need = 250;
  let style: React.CSSProperties = {};
  if (box && vp.h > 0) {
    const below = vp.h - (box.top + box.height + pad);
    const above = box.top - pad;
    const left = Math.min(Math.max(box.left, 16), Math.max(16, vp.w - width - 16));
    if (below >= need) style = { top: box.top + box.height + pad + 12, left, width };
    else if (above >= need) style = { bottom: vp.h - box.top + pad + 12, left, width };
    else style = { bottom: 16, left: Math.max(16, (vp.w - width) / 2), width };
  }

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="ทัวร์แนะนำการใช้งาน" data-testid="tour">
      {box ? (
        <div
          className="pointer-events-none absolute rounded-2xl ring-2 ring-white transition-all duration-200"
          style={{
            top: box.top - pad,
            left: box.left - pad,
            width: box.width + pad * 2,
            height: box.height + pad * 2,
            boxShadow: "0 0 0 9999px rgba(0,0,0,0.6)",
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-black/60" />
      )}
      <div className={box ? "absolute" : "absolute inset-0 flex items-center justify-center p-4"} style={box ? style : undefined}>
        <div className="w-full max-w-sm rounded-2xl border bg-card p-4 shadow-xl">
          <p className="text-xs font-semibold text-primary" data-testid="tour-count">
            {position} / {shown.length}
          </p>
          <h3 className="mt-1 text-lg font-bold" data-testid="tour-title">{step.title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
          <div className="mt-4 flex items-center justify-between gap-2">
            <div>
              {prevIndex >= 0 && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setIndex(prevIndex)} data-testid="tour-prev">
                  ย้อนกลับ
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={endAll} data-testid="tour-end">
                จบการทัวร์
              </Button>
              <Button ref={nextRef} type="button" size="sm" onClick={() => (last ? finishPage() : setIndex(nextIndex))} data-testid="tour-next">
                {last ? "เข้าใจแล้ว" : "ต่อไป"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}