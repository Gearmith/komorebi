import type { ButtonHTMLAttributes, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: "bg-accent text-on-accent hover:bg-accent-strong",
  secondary: "border border-line bg-surface text-ink hover:bg-surface-muted",
  ghost: "text-ink hover:bg-surface-muted",
  danger: "text-danger hover:bg-danger-soft",
};

/** Shared look of buttons, for links that must look like one. */
export function buttonClasses(variant: Variant = "secondary", size: "md" | "sm" = "md"): string {
  return cn(
    "inline-flex cursor-pointer items-center justify-center gap-2 rounded-full font-medium",
    "[-webkit-tap-highlight-color:transparent] transition-[color,background-color,transform] duration-200 ease-settle active:scale-[0.96]",
    "disabled:cursor-not-allowed disabled:opacity-55",
    size === "md" ? "min-h-11 px-5 text-[0.95rem]" : "min-h-11 px-4 text-sm sm:min-h-9",
    VARIANT_CLASSES[variant],
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "md" | "sm";
  /** Shows a spinner and disables the button while an action runs. */
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({ variant, size, loading = false, icon, className, children, disabled, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonClasses(variant, size), className)}
    >
      {loading ? <LoaderCircle aria-hidden className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accessible name; the button shows only an icon. */
  label: string;
  tone?: "default" | "reader";
}

export function IconButton({ label, tone = "default", className, children, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      {...props}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full",
        "[-webkit-tap-highlight-color:transparent] transition-[color,background-color,transform] duration-200 ease-settle active:scale-90",
        "disabled:cursor-not-allowed disabled:opacity-40",
        tone === "reader" ? "text-reader-ink hover:bg-white/10" : "text-ink hover:bg-surface-muted",
        className,
      )}
    >
      {children}
    </button>
  );
}
