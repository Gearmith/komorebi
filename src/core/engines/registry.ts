import { inmangaEngine } from "./inmanga";
import { madaraEngine } from "./madara";
import { mangadexEngine } from "./mangadex";
import { mangathemesiaEngine } from "./mangathemesia";
import type { EngineId, SourceEngine } from "./types";

const ENGINES: Record<EngineId, SourceEngine> = {
  mangadex: mangadexEngine,
  inmanga: inmangaEngine,
  madara: madaraEngine,
  mangathemesia: mangathemesiaEngine,
};

export const ENGINE_IDS = Object.keys(ENGINES) as EngineId[];

export function isEngineId(value: string): value is EngineId {
  return value in ENGINES;
}

export function getEngine(id: EngineId): SourceEngine {
  return ENGINES[id];
}
