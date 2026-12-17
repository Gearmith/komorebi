"use client";

import { useState } from "react";
import type { Compatibility } from "@/core/engines/types";
import { installSource, markIncompatible } from "@/core/library/library";
import type { InstalledSource } from "@/core/library/types";
import { updateLibrary } from "@/features/library/store";
import { apiGet, describeError, detectUrl } from "@/lib/api";

/** A source the reader wants to add, before its engine is known. */
export type SourceCandidate = Omit<InstalledSource, "engine">;

export type InstallResult = { installed: true } | { installed: false; message: string };

export const INCOMPATIBLE_LABELS = {
  unsupported: "Not supported yet",
  blocked: "Blocked by the site",
  unreachable: "Site unreachable",
} as const;

const INCOMPATIBLE_MESSAGES = {
  unsupported: "Komorebi has no engine for this site yet.",
  blocked: "The site blocks automated readers, so it cannot be read from here.",
  unreachable: "The site did not answer. It may be down; try again later.",
} as const;

/**
 * Adds sources after testing them: a source is installed only when an engine
 * can actually read a chapter from it. Sources that fail are remembered, so
 * the catalog can say why before the reader tries to use them.
 */
export function useSourceInstaller() {
  const [checking, setChecking] = useState<ReadonlySet<string>>(new Set());

  const install = async (candidate: SourceCandidate): Promise<InstallResult> => {
    setChecking((current) => new Set(current).add(candidate.key));
    try {
      const compatibility = await apiGet<Compatibility>(detectUrl(candidate));
      if (compatibility.engine) {
        const { engine } = compatibility;
        updateLibrary((state) => installSource(state, { ...candidate, engine }));
        return { installed: true };
      }
      const { reason } = compatibility;
      updateLibrary((state) => markIncompatible(state, candidate.key, reason));
      return { installed: false, message: INCOMPATIBLE_MESSAGES[reason] };
    } catch (error) {
      return { installed: false, message: describeError(error) };
    } finally {
      setChecking((current) => {
        const next = new Set(current);
        next.delete(candidate.key);
        return next;
      });
    }
  };

  return { install, isChecking: (key: string) => checking.has(key) };
}
