import { mangaoniEngine } from "@/core/engines/mangaoni";
import { mangaKey } from "@/core/library/library";
import type { LibraryManga } from "@/core/library/types";
import { buildNotices, findNews, nextToCheck, unannounced, type News, type SeriesChecks } from "@/core/notices/new-chapters";
import { bearerMatches } from "@/core/security/access";
import { SOURCE } from "@/core/source/source";
import { readLibraryCopy } from "@/server/library-copy";
import { canSendNotices, listSubscriptions, sendNotices } from "@/server/push";
import { databaseFailure, query } from "@/server/supabase";

export const maxDuration = 60;

/** Manga looked at in one run; the others wait for the next. */
const MANGA_PER_RUN = 24;
const PARALLEL_REQUESTS = 3;
/** No more requests to the source after this, so the run ends in time. */
const STOP_ASKING_MS = 30_000;

/**
 * POST /api/cron/new-chapters — looks for new chapters of the manga in the
 * library and tells the devices. Called by the scheduler of the database; see
 * `supabase/cron.sql`.
 */
export async function POST(request: Request): Promise<Response> {
  if (!(await bearerMatches(request.headers.get("authorization"), process.env.KOMOREBI_CRON_SECRET))) {
    return Response.json({ error: { kind: "unauthorized", message: "Wrong secret" } }, { status: 401 });
  }
  if (!canSendNotices()) return Response.json({ checked: 0, news: 0, sent: 0 });
  try {
    const [subscriptions, copy] = await Promise.all([listSubscriptions(), readLibraryCopy()]);
    if (subscriptions.length === 0 || !copy) return Response.json({ checked: 0, news: 0, sent: 0 });
    const { state } = copy;

    const rows = await query<{ manga_key: string; latest_id: string; checked_at: string }[]>("series_checks?select=manga_key,latest_id,checked_at");
    const checks: SeriesChecks = Object.fromEntries(rows.map((row) => [row.manga_key, { latestId: row.latest_id, checkedAt: Date.parse(row.checked_at) }]));

    const started = Date.now();
    const pending = nextToCheck(state, checks, MANGA_PER_RUN);
    const news: News[] = [];
    const checked: { manga_key: string; latest_id: string; checked_at: string }[] = [];
    const look = async (manga: LibraryManga) => {
      const key = mangaKey(manga);
      const chapters = await mangaoniEngine.chapters(SOURCE, manga.mangaId).catch((error: unknown) => {
        console.error(`Could not check ${manga.title}: ${String(error)}`);
        return [];
      });
      const now = Date.now();
      const found = findNews(state, manga, chapters, checks[key] ?? null, now);
      if (found) news.push(found);
      // One that failed goes to the end of the line too, still knowing its last chapter.
      checked.push({ manga_key: key, latest_id: chapters[0]?.id ?? checks[key]?.latestId ?? "", checked_at: new Date(now).toISOString() });
    };
    const work = async () => {
      for (let manga = pending.shift(); manga && Date.now() - started < STOP_ASKING_MS; manga = pending.shift()) {
        await look(manga);
      }
    };
    await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, work));

    const { sent, missed } = await sendNotices(subscriptions, buildNotices(news));
    // After sending: a run that breaks before this announces them again instead of losing them.
    const again = unannounced(news, missed);
    const settled = checked.filter((row) => !again.has(row.manga_key));
    if (settled.length > 0) await query("series_checks", { method: "POST", body: settled, prefer: "resolution=merge-duplicates" });
    return Response.json({ checked: checked.length, news: news.length, sent });
  } catch (error) {
    return databaseFailure(error);
  }
}
