import { mergeLibraries, sameLibrary } from "./merge";
import type { LibraryState } from "./types";

/*
 * Joins the library of a device with the copy in the cloud, in an order that
 * an interruption at any step cannot turn into something lost.
 */

/** Names one version of the copy. The epoch changes when the copy is made again from nothing. */
export interface CopyVersion {
  epoch: string;
  revision: number;
}

/** What the device and the copy had the last time they agreed. */
export interface Agreed extends CopyVersion {
  library: LibraryState;
  /** Sent after that, without an answer yet. */
  sent?: LibraryState;
}

export type CopyAnswer = { unchanged: true } | { unchanged: false; version: CopyVersion | null; library: LibraryState | null };

export interface JoinPorts {
  /** `null` when this device never agreed with the copy, or lost its library since. */
  readAgreed(): Agreed | null;
  writeAgreed(agreed: Agreed): void;
  getLibrary(): LibraryState;
  /** @returns `false` when the device could not store it. */
  replaceLibrary(library: LibraryState): boolean;
  fetchCopy(known: CopyVersion | null): Promise<CopyAnswer>;
  /** @returns `null` when another device wrote first. */
  putCopy(library: LibraryState, seen: CopyVersion | null): Promise<CopyVersion | null>;
}

/** Each time another device writes first, the join starts again. */
const MAX_ATTEMPTS = 4;

/** The library both sides last had in common, or `null` when that cannot be told. */
function commonBase(agreed: Agreed | null, version: CopyVersion | null, remote: LibraryState): LibraryState | null {
  // The copy was made again or put back to an earlier time: what it lacks was not removed by anyone.
  if (!agreed || !version || version.epoch !== agreed.epoch || version.revision < agreed.revision) return null;
  // The last write arrived, though its answer did not.
  if (agreed.sent && sameLibrary(agreed.sent, remote)) return agreed.sent;
  return agreed.library;
}

export async function joinCopy(ports: JoinPorts): Promise<void> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const agreed = ports.readAgreed();
    const answer = await ports.fetchCopy(agreed);
    if (answer.unchanged && !agreed) throw new Error("The copy is unchanged from an unknown version");
    const version: CopyVersion | null = answer.unchanged ? { epoch: agreed!.epoch, revision: agreed!.revision } : answer.version;
    const remote = answer.unchanged ? agreed!.library : answer.library;

    const local = ports.getLibrary();
    const merged = remote ? mergeLibraries(commonBase(agreed, version, remote), local, remote) : local;
    // The library first: an agreement with more than the library has would read as things removed here.
    if (!sameLibrary(merged, local) && !ports.replaceLibrary(merged)) throw new Error("The device did not store the library");
    const upToDate = remote !== null && sameLibrary(merged, remote);
    // Before sending: the device has now taken in this version of the copy, whatever happens next.
    if (remote && version && !(upToDate && answer.unchanged && !agreed?.sent)) {
      ports.writeAgreed({ ...version, library: remote, ...(!upToDate && { sent: merged }) });
    }
    if (upToDate) return;

    const written = await ports.putCopy(merged, version);
    if (!written) continue;
    ports.writeAgreed({ ...written, library: merged });
    return;
  }
  throw new Error("Other devices kept writing first");
}
