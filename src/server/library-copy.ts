import type { CopyVersion } from "@/core/library/join";
import { parseLibraryState } from "@/core/library/library";
import type { LibraryState } from "@/core/library/types";
import { DatabaseError, query } from "./supabase";

export interface LibraryCopy extends CopyVersion {
  state: LibraryState;
}

export async function readLibraryCopy(): Promise<LibraryCopy | null> {
  const [row] = await query<(CopyVersion & { state: unknown })[]>("library?id=eq.owner&select=state,epoch,revision");
  return row ? { ...row, state: parseLibraryState(row.state) } : null;
}

export async function isCurrent({ epoch, revision }: CopyVersion): Promise<boolean> {
  return (await query<unknown[]>(`library?id=eq.owner&epoch=eq.${epoch}&revision=eq.${revision}&select=revision`)).length > 0;
}

/**
 * Replaces the copy, only when it is still the one the device saw.
 *
 * @param seen `null` when there was no copy yet.
 * @returns the new version, or `null` when another device wrote first.
 */
export async function writeLibraryCopy(state: LibraryState, seen: CopyVersion | null): Promise<CopyVersion | null> {
  const prefer = "return=representation";
  if (!seen) {
    try {
      const [row] = await query<CopyVersion[]>("library?select=epoch,revision", { method: "POST", body: { state, revision: 1 }, prefer });
      return row;
    } catch (error) {
      if (error instanceof DatabaseError && error.status === 409) return null;
      throw error;
    }
  }
  const [row] = await query<CopyVersion[]>(`library?id=eq.owner&epoch=eq.${seen.epoch}&revision=eq.${seen.revision}&select=epoch,revision`, {
    method: "PATCH",
    body: { state, revision: seen.revision + 1, updated_at: new Date().toISOString() },
    prefer,
  });
  return row ?? null;
}
