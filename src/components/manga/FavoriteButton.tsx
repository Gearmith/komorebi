"use client";

import { useState } from "react";
import { Heart } from "lucide-react";
import { IconButton } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

/** Heart that answers to the tap that fills it, not to being shown already filled. */
export function FavoriteButton({ favorite, onToggle, disabled }: { favorite: boolean; onToggle: () => void; disabled?: boolean }) {
  const [tapped, setTapped] = useState(false);
  return (
    <IconButton
      label={favorite ? "Quitar de favoritos" : "Agregar a favoritos"}
      aria-pressed={favorite}
      disabled={disabled}
      onClick={() => {
        setTapped(true);
        onToggle();
      }}
      className="border border-line bg-surface"
    >
      <Heart aria-hidden className={cn("size-5 transition-colors duration-200", favorite && "fill-accent text-accent", favorite && tapped && "animate-pop")} />
    </IconButton>
  );
}
