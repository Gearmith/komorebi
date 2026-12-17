import type { ReactNode } from "react";
import { CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";

type Tone = "info" | "positive" | "danger";

const TONES: Record<Tone, { classes: string; Icon: typeof Info }> = {
  info: { classes: "border-line bg-surface-muted text-ink", Icon: Info },
  positive: { classes: "border-positive/30 bg-positive-soft text-ink", Icon: CircleCheck },
  danger: { classes: "border-danger/30 bg-danger-soft text-ink", Icon: TriangleAlert },
};

interface NoticeProps {
  tone?: Tone;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** Inline message. Errors are announced to assistive technology. */
export function Notice({ tone = "info", title, children, action, className }: NoticeProps) {
  const { classes, Icon } = TONES[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("flex items-start gap-3 rounded-card border px-4 py-3 text-sm", classes, className)}
    >
      <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", tone === "danger" && "text-danger", tone === "positive" && "text-positive")} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-medium">{title}</p>}
        <div className="text-ink-muted">{children}</div>
      </div>
      {action}
    </div>
  );
}

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ icon, title, children, action }: EmptyStateProps) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-16 text-center">
      <div aria-hidden className="flex size-14 items-center justify-center rounded-full bg-accent-soft text-accent">
        {icon}
      </div>
      <h2 className="font-display text-xl font-medium">{title}</h2>
      <p className="text-ink-muted">{children}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-shimmer rounded-card bg-surface-muted", className)} />;
}

interface BadgeProps {
  tone?: "neutral" | "accent" | "positive" | "danger";
  children: ReactNode;
}

const BADGE_TONES = {
  neutral: "bg-surface-muted text-ink-muted",
  accent: "bg-accent-soft text-accent-strong",
  positive: "bg-positive-soft text-positive",
  danger: "bg-danger-soft text-danger",
};

export function Badge({ tone = "neutral", children }: BadgeProps) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", BADGE_TONES[tone])}>
      {children}
    </span>
  );
}
