import { cn } from "@/lib/utils";
import { LogoLoader } from "@/components/ui/logo-loader";

export function BouncingDots({ className, label = "กำลังโหลด" }: { className?: string; label?: string }) {
  return (
    <span role="status" aria-label={label} className={cn("inline-flex items-center gap-1", className)} data-testid="bouncing-dots">
      {[0, 150, 300].map((d) => (
        <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-current" style={{ animationDelay: `${d}ms` }} aria-hidden />
      ))}
    </span>
  );
}

export function PageLoading({ text = "กำลังโหลด" }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-primary">
      <LogoLoader label={text} />
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
}