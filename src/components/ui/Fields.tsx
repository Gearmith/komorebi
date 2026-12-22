"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/cn";

const FIELD_CLASSES =
  "min-h-11 w-full rounded-xl border border-control-line bg-surface px-3.5 text-base text-ink placeholder:text-ink-muted transition-colors duration-200 hover:border-ink-muted";

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
  /** Keeps the label for assistive technology but hides it visually. */
  hideLabel?: boolean;
}

export function TextField({ label, hint, error, hideLabel = false, className, ...props }: TextFieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className={cn("text-sm font-medium", hideLabel && "sr-only")}>
        {label}
      </label>
      <input
        id={id}
        {...props}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(FIELD_CLASSES, error && "border-danger")}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-sm text-ink-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

interface SearchFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
}

export function SearchField({ label, className, ...props }: SearchFieldProps) {
  const id = useId();
  return (
    <div className={cn("relative", className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted" />
      <input id={id} type="search" enterKeyHint="search" {...props} className={cn(FIELD_CLASSES, "rounded-full pl-10")} />
    </div>
  );
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hideLabel?: boolean;
  children: ReactNode;
}

export function SelectField({ label, hideLabel = false, className, children, ...props }: SelectFieldProps) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className={cn("text-sm font-medium", hideLabel && "sr-only")}>
        {label}
      </label>
      <select id={id} {...props} className={cn(FIELD_CLASSES, "cursor-pointer pr-8")}>
        {children}
      </select>
    </div>
  );
}

interface SegmentedProps<T extends string | number> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** Small set of mutually exclusive choices, shown as a pill group. */
export function Segmented<T extends string | number>({ label, value, options, onChange }: SegmentedProps<T>) {
  const selected = options.findIndex((option) => option.value === value);
  return (
    <div role="group" aria-label={label} className="relative inline-grid max-w-full auto-cols-fr grid-flow-col self-start rounded-full bg-surface-muted p-1">
      {selected >= 0 && (
        <span
          aria-hidden
          className="absolute inset-y-1 left-1 rounded-full bg-surface-raised shadow-soft transition-transform duration-350 ease-settle"
          style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${selected * 100}%)` }}
        />
      )}
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            "relative min-h-11 cursor-pointer rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors duration-200 [-webkit-tap-highlight-color:transparent] sm:min-h-9",
            option.value === value ? "text-ink" : "text-ink-muted hover:text-ink",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

interface SwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Switch({ label, description, checked, onChange }: SwitchProps) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <div>
        <p id={`${id}-label`} className="font-medium">
          {label}
        </p>
        {description && (
          <p id={`${id}-description`} className="text-sm text-ink-muted">
            {description}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-description` : undefined}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors duration-200",
          "before:absolute before:-inset-2 before:content-['']",
          checked ? "bg-accent" : "bg-control-line",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "absolute top-1 left-1 size-5 rounded-full bg-[#fffdf9] shadow-soft transition-transform duration-200",
            checked && "translate-x-5",
          )}
        />
      </button>
    </div>
  );
}
