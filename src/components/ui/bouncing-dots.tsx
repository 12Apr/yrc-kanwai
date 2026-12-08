import { cn } from "@/lib/utils";

/** จุดกระเด้ง 3 จุด ใช้บอกผู้ใช้ว่ากำลังโหลด */
export function BouncingDots({ className, label = "กำลังโหลด" }: { className?: string; label?: string }) {
  return (
    <span role="status" aria-label={label} className={cn("inline-flex items-center gap-1", className)} data-testid="bouncing-dots">
      {[0, 150, 300].map((d) => (
        <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-current" style={{ animationDelay: `${d}ms` }} aria-hidden />
      ))}
    </span>
  );
}

/** บล็อกโหลดเต็มพื้นที่ (กลางหน้า) */
export function PageLoading({ text = "กำลังโหลด" }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-primary">
      <BouncingDots className="[&>span]:h-2.5 [&>span]:w-2.5" label={text} />
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
}