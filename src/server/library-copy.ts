import { parseLibraryState } from "@/core/library/library";
import type { LibraryState } from "@/core/library/types";
import { DatabaseError, query } from "./supabase";

/** The library in the database. Revision 0 means there is none yet. */
export interface LibraryCopy {
  state: LibraryState | null;
  revision: number;
}

export async function readLibraryCopy(): Promise<LibraryCopy> {
  const [row] = await query<{ state: unknown; revision: number }[]>("library?id=eq.owner&select=state,revision");
  return row ? { state: parseLibraryState(row.state), revision: row.revision } : { state: null, revision: 0 };
}

export async function readLibraryRevision(): Promise<number> {
  const [row] = await query<{ revision: number }[]>("library?id=eq.owner&select=revision");
  return row?.revision ?? 0;
}

/**
 * Replaces the copy, only when it is still at the revision the device saw.
 *
 * @returns the new revision, or `null` when another device wrote first.
 */
export async function writeLibraryCopy(state: LibraryState, seen: number): Promise<number | null> {
  const revision = seen + 1;
  if (seen === 0) {
    try {
      await query("library", { method: "POST", body: { state, revision } });
      return revision;
    } catch (error) {
      if (error instanceof DatabaseError && error.status === 409) return null;
      throw error;
    }
  }
  const updated = await query<unknown[]>(`library?id=eq.owner&revision=eq.${seen}&select=revision`, {
    method: "PATCH",
    body: { state, revision, updated_at: new Date().toISOString() },
    prefer: "return=representation",
  });
  return updated.length > 0 ? revision : null;
}
