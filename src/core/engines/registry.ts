import { inmangaEngine } from "./inmanga";
import { madaraEngine } from "./madara";
import { mangadexEngine } from "./mangadex";
import { mangaoniEngine } from "./mangaoni";
import { mangathemesiaEngine } from "./mangathemesia";
import type { EngineId, SourceEngine } from "./types";

const ENGINES: Record<EngineId, SourceEngine> = {
  mangadex: mangadexEngine,
  inmanga: inmangaEngine,
  mangaoni: mangaoniEngine,
  madara: madaraEngine,
  mangathemesia: mangathemesiaEngine,
};

export function getEngine(id: EngineId): SourceEngine {
  return ENGINES[id];
}
