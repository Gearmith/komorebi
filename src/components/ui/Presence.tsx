"use client";

import { useState, type ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** A floating notice that rises when `show` turns on, and sinks before it is removed. */
export function Presence({ show, className, children, ...props }: ComponentProps<"div"> & { show: boolean }) {
  const [present, setPresent] = useState(show);
  if (show && !present) setPresent(true);
  if (!present) return null;
  return (
    <div
      {...props}
      data-leaving={show ? undefined : ""}
      // A notice on its way out takes no taps.
      inert={!show}
      onAnimationEnd={(event) => {
        if (!show && event.target === event.currentTarget) setPresent(false);
      }}
      className={cn("animate-rise", className)}
    >
      {children}
    </div>
  );
}
