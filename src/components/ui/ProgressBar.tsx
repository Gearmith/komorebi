import { cn } from "@/lib/cn";

/** How much is done, from 0 to 1. Decorative: the figures go next to it as text. */
export function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <div aria-hidden className={cn("h-1 overflow-hidden rounded-full bg-track", className)}>
      <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(1, Math.max(0, value)) * 100}%` }} />
    </div>
  );
}
