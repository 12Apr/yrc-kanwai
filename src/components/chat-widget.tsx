"use client";

import { BouncingDots, PageLoading } from "@/components/ui/bouncing-dots";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, Sparkles, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { Msg } from "@/lib/chat-guard";
import { getSupabase, hasSupabase } from "@/lib/supabase";

const SUGGEST = [
  "ฟรีแลนซ์ต้องยื่นภาษีไหม",
  "ใบ 50 ทวิ คืออะไร",
  "หักเหมากับตามจริง ต่างกันยังไง",
  "ควรกันเงินภาษียังไงถ้ารายได้ไม่แน่นอน",
];

function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, i) => {
        const bullet = /^\s*([-•*]|\d+[.)])\s+/.test(line);
        const clean = line.replace(/^\s*([-•*])\s+/, "• ");
        return (
          <p key={i} className={bullet ? "pl-2" : i > 0 ? "mt-1.5" : ""}>
            {clean.split("**").map((s, j) => (j % 2 ? <strong key={j}>{s}</strong> : <span key={j}>{s}</span>))}
          </p>
        );
      })}
    </>
  );
}

/** ปุ่มวงกลมมุมขวาล่าง กดแล้วเปิดแชตที่ปรึกษา (ไม่คำนวณภาษี) */
export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  // โหมดตรวจแบบ: ส่งตัวเลขในแบบให้ AI ดูได้ต่อเมื่อผู้ใช้กดยินยอม
  const [review, setReview] = useState<{ id: string; name: string; consented: boolean } | null>(null);

  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent<{ id: string; name: string }>).detail;
      if (!d?.id) return;
      setReview({ id: d.id, name: d.name, consented: false });
      setMsgs([]);
      setOpen(true);
    };
    window.addEventListener("ruko:review", h);
    return () => window.removeEventListener("ruko:review", h);
  }, []);

  useEffect(() => {
    if (open) end.current?.scrollIntoView({ block: "end" });
  }, [msgs, busy, open]);
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open]);

  async function send(q: string, auto = false) {
    const content = q.trim();
    if (!content || busy) return;
    if (review && !review.consented && !auto) return;
    const next: Msg[] = [...msgs, { role: "user", content: content.slice(0, 600) }];
    setMsgs(next);
    setText("");
    setBusy(true);
    try {
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (review) {
        const token = hasSupabase ? (await getSupabase().auth.getSession()).data.session?.access_token : undefined;
        if (token) headers.authorization = `Bearer ${token}`;
      }
      const res = await fetch("/api/chat", { method: "POST", headers, body: JSON.stringify({ messages: next, ...(review ? { filingId: review.id } : {}) }) });
      const data = await res.json();
      const fail = res.status === 401 ? "ต้องเข้าสู่ระบบใหม่ก่อนจึงตรวจแบบได้" : res.status === 404 ? "ไม่พบแบบนี้ (อาจถูกลบแล้ว)" : "ขออภัย ตอบไม่ได้ในตอนนี้";
      setMsgs([...next, { role: "assistant", content: data.reply ?? fail }]);
    } catch {
      setMsgs([...next, { role: "assistant", content: "เชื่อมต่อไม่สำเร็จ ลองใหม่อีกครั้งนะครับ" }]);
    } finally {
      setBusy(false);
    }
  }
  const exitReview = () => {
    setReview(null);
    setMsgs([]);
  };
  function consent() {
    if (!review) return;
    setReview({ ...review, consented: true });
    send("ช่วยตรวจแบบนี้ก่อนยื่นจริงให้หน่อย มีจุดไหนที่ควรเช็กหรือสงสัยไหม", true);
  }

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label="แชตที่ปรึกษาการเงินและภาษี"
          data-testid="chat-panel"
          className="fixed bottom-20 right-4 z-40 md:bottom-24 flex h-[min(34rem,calc(100vh-7rem))] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border bg-card shadow-xl"
        >
          <div className="flex items-start justify-between bg-primary px-3 py-2 text-primary-foreground">
            <div>
              <div className="flex items-center gap-1.5 text-sm font-bold">
                <Sparkles className="h-4 w-4" /> น้องกัน ที่ปรึกษาการเงินและภาษี
              </div>
              <div className="text-[11px] opacity-90">{review ? `ตรวจแบบ: ${review.name}` : "ให้คำปรึกษาได้ แต่ไม่คำนวณภาษี"}</div>
            </div>
            <button onClick={() => setOpen(false)} aria-label="ปิดแชต" data-testid="chat-close" className="rounded p-1 hover:bg-white/20">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto px-3 py-2" data-testid="chat-log">
            {review && !review.consented && (
              <div className="space-y-2 text-sm" data-testid="review-consent">
                <p className="font-semibold">ส่งแบบ "{review.name}" ให้น้องกันตรวจ?</p>
                <p className="text-xs text-muted-foreground">จะส่งตัวเลขในแบบ (เงินได้ ลดหย่อน ภาษีที่คำนวณแล้ว) ไปยังผู้ให้บริการ AI เพื่อตรวจความสมเหตุสมผล ไม่ส่งชื่อ เลขบัตร หรือเลขบัญชี น้องกันจะไม่คำนวณภาษีใหม่ แต่จะชี้จุดที่ควรเช็กและถามถ้าสงสัย ผลเป็นเพียงคำแนะนำเบื้องต้น ไม่ใช่การรับรองความถูกต้อง</p>
                <div className="flex gap-2">
                  <button onClick={consent} data-testid="review-agree" className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">ยินยอมและเริ่มตรวจ</button>
                  <button onClick={exitReview} className="rounded-md border px-3 py-1.5 text-xs font-semibold">ยกเลิก</button>
                </div>
              </div>
            )}
            {msgs.length === 0 && !review && (
              <div data-testid="chat-suggest">
                <p className="mb-2 text-sm">สวัสดีครับ ผมช่วยตอบเรื่องการยื่นภาษี เอกสาร ลดหย่อน และการจัดการเงินได้ ลองถามได้เลย</p>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGEST.map((s) => (
                    <button key={s} onClick={() => send(s)} className="rounded-full border px-2.5 py-1 text-xs font-semibold text-primary hover:bg-accent">
                      {s}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-[11px] text-muted-foreground">ข้อมูลเป็นความรู้ทั่วไป ไม่ใช่คำปรึกษาจากผู้ได้รับใบอนุญาต ส่วนตัวเลขภาษีให้ใช้ตัวช่วย ภ.ง.ด.90/91 ในหน้า "เตรียมยื่น"</p>
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div
                  data-testid={m.role === "user" ? "chat-user" : "chat-bot"}
                  className={
                    m.role === "user"
                      ? "max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground"
                      : "max-w-[90%] rounded-2xl rounded-bl-sm border bg-background px-3 py-2 text-sm"
                  }
                >
                  <Rich text={m.content} />
                </div>
              </div>
            ))}
            {busy && <div className="flex items-center gap-2 text-xs text-muted-foreground"><BouncingDots className="text-primary" label="น้องกันกำลังพิมพ์" /> น้องกันกำลังพิมพ์</div>}
            <div ref={end} />
          </div>

          {review?.consented && (
            <button onClick={exitReview} data-testid="review-exit" className="border-t px-3 py-1 text-left text-[11px] text-muted-foreground underline">
              ออกจากโหมดตรวจแบบ
            </button>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
            className="flex gap-2 border-t p-2"
          >
            <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={600} placeholder={review ? "ตอบคำถามของน้องกัน หรือถามเพิ่ม…" : "ถามเรื่องภาษีหรือการเงิน…"} disabled={!!review && !review.consented} data-testid="chat-input" />
            <button
              type="submit"
              disabled={busy || !text.trim()}
              aria-label="ส่ง"
              data-testid="chat-send"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {!open && (
      <button
        onClick={() => setOpen(true)}
        aria-label="เปิดแชตที่ปรึกษาการเงินและภาษี"
        data-testid="chat-fab"
        className="fixed bottom-20 right-4 z-50 md:bottom-6 flex h-14 w-14 items-center justify-center rounded-full bg-orange-500 text-white shadow-lg hover:bg-orange-600 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <MessageCircle className="h-6 w-6" />
      </button>
      )}
    </>
  );
}