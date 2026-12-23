# One source, cloud copy and notices

Objective: MangaOni is the only source, the library has a copy in Supabase, Buscar filters by genre and status, and the phone announces new chapters. Branch `feat/mangaoni-only`, from `origin/main`. Delivery: ask-on-risk; the owner opens the pull request. Tests: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.

## Specs

- S1. "en vez de manejar todas las fuentes manejaria solo MangaOni, y la pondria por defecto sin importar nada". No repositories, catalog, source picker or adult switch. Favorites, progress and read chapters of an installed MangaOni are kept. Entries of other sources stay in the library, and opening one offers to look for it in MangaOni or remove it.
- S2. Automatic copy of the library in Supabase ("Le creamos entonces una base de datos en supabase?"), shared by every device. Only the server talks to Supabase. Without its variables the app works as before, on the device only.
- S3. Buscar filters by genre and by status.
- S4. Notices of new chapters on the phone, with the app closed.

Order: "Me gustaria que hagamos los 3 puntos y lo de MangaOni como unica fuente."

## Tasks

- T1 (S1): MangaOni as the only source, with the migration of the stored library. Route: inline. Status: done. Commit: deb0da2. Risk: item 1 (keys of the stored library change).
- T2 (S3): genre and status filters. Route: inline. Status: done. Evidence: 3 tests RED (no function), then GREEN. Risk: none.
- T3 (S2): cloud copy. Route: inline. Status: done, not yet run against the real project. Evidence: merge tests RED (no module), then GREEN. Risk: item 1 (joins and overwrites the stored library).
- T4 (S4): notices. Route: inline. Status: done, not yet seen on an iPhone. Evidence: rule tests RED (no module), then GREEN. Risk: item 2 (a route outside the access gate, with its own secret).

## Log

- L1 (2026-12-23, user verbatim): "Siento que la app esta super completa, que sientes que le falta? Sabes que haria yo, en vez de manejar todas las fuentes manejaria solo MangaOni, y la pondria por defecto sin importar nada, al final es la unica que tiene lector y que se puede usar, de resto ninguna otra se puede." Then: "Le creamos entonces una base de datos en supabase? Dime que mas le pongo ahi. Me gustaria que hagamos los 3 puntos y lo de MangaOni como unica fuente." The three points: automatic copy, exploring by genre and status, notices of new chapters.
- L2 (2026-12-23, decision): the fixed source keeps the id MangaOni has in the Keiyoushi index (`2202687009511923782`), so a library that installed it from the catalog needs no change of keys. One added by hand is moved to that id.
- L3 (2026-12-23, evidence): `/directorio` of manga-oni.com takes `genero` (37 numeric values) and `estado` (1 in progress, 0 finished); a request with each answered different lists. Its search takes neither.
- L4 (2026-12-23, evidence): with a library in the old format (MangaOni added by hand plus InManga) in Chrome at 393x852, One Piece kept its favorite, position (chapter 1201, page 4) and read chapter; the InManga entry offers "Buscar en MangaOni" and "Quitar de la biblioteca". Filters checked against the live site.
- L5 (2026-12-23, decision): three-way join against the last agreed library, instead of last write wins. Without it a phone that was offline would erase what was read elsewhere, or bring back what was removed.
- L6 (2026-12-23, decision): the job runs from pg_cron in Supabase, because Vercel Hobby allows one run a day. It also keeps the free project in use.
- L7 (2026-12-23, evidence): production build against a throwaway Postgres 17 with PostgREST 12.2.3 and a fake push service. The schema runs twice without error and `anon` is refused. A stale revision gets 409. An empty second browser received favorites, position and theme. The job sent nothing on the first run, one notice when a chapter was new, nothing again after, and forgot the device that answered 410. Not tested: `cron.sql` (no pg_cron here), a real push service, a real iPhone.
- L8 (2026-12-23, independent verification of 2b39562): S1 and S3 pass; S2 failed and S4 was partial. A write refused or left unanswered could bring back removed items; a device that lost its library, or a restored or emptied copy, could wipe what others had; a push service that was down lost the notice; manga that always failed kept the queue. All corrected, each with a regression test except the order of the queue after a failure. The copy now has an epoch.
- L9 (2026-12-23, evidence): repeating L7 found one more wipe, introduced by the correction: the agreement was read before noticing that the library was gone. Pinned in `src/lib/cloud-copy.test.ts` (2 tests RED, then GREEN). After it: the browser that lost its library recovered it and the copy stayed whole; with the push service answering 503 the notice went out on the next run, once.
- L10 (2026-12-23, known limit): if a write arrives without an answer and another device writes before this one asks again, something undone here meanwhile can come back. Native review: due (`high_risk`), not started.
