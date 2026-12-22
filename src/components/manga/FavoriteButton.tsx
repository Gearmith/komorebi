"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/cn";

/** Star that answers to the tap that fills it, not to being shown already filled. */
export function FavoriteButton({ favorite, onToggle, disabled }: { favorite: boolean; onToggle: () => void; disabled?: boolean }) {
  const [tapped, setTapped] = useState(false);
  return (
    <button
      type="button"
      aria-label="Favorito"
      aria-pressed={favorite}
      disabled={disabled}
      onClick={() => {
        setTapped(true);
        onToggle();
      }}
      className="glass-dark pressable flex size-12.5 shrink-0 cursor-pointer items-center justify-center rounded-full"
    >
      <Star aria-hidden className={cn("size-5.75 text-amber transition-[fill] duration-200", favorite && "fill-amber", favorite && tapped && "animate-pop")} strokeWidth={2.1} />
    </button>
  );
}
