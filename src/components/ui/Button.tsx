import type { ButtonHTMLAttributes, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: "bg-action text-on-action",
  secondary: "bg-surface-muted text-ink",
  ghost: "text-accent",
  danger: "text-danger",
};

/** Shared look of buttons, for links that must look like one. */
export function buttonClasses(variant: Variant = "secondary", size: "lg" | "md" | "sm" = "md"): string {
  return cn(
    "inline-flex cursor-pointer items-center justify-center gap-2 rounded-full font-semibold",
    "[-webkit-tap-highlight-color:transparent] transition-[color,background-color,transform] duration-200 ease-settle active:scale-[0.96]",
    "disabled:cursor-not-allowed disabled:opacity-55",
    size === "lg" ? "min-h-12.5 px-6 text-[1.0625rem]" : "min-h-11 px-4 text-[0.9375rem]",
    VARIANT_CLASSES[variant],
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "lg" | "md" | "sm";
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
}

export function IconButton({ label, className, children, ...props }: IconButtonProps) {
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
        "text-ink",
        className,
      )}
    >
      {children}
    </button>
  );
}
