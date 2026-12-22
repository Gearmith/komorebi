# Komorebi

A calm, personal manga reader that runs on Vercel alone. It lists the sources of Keiyoushi-format repositories, reads the ones it has an engine for, and remembers your favorites and the page you were on.

## Quick path

1. Install and start it:

   ```bash
   npm install
   npm run dev
   ```

2. Open <http://localhost:3000>.
3. Go to **Hoy → Ajustes → Fuentes → Repositorios** and choose **Usar el repositorio de Keiyoushi**.
4. In **Catálogo**, add a source (for example InManga or MangaDex). It is tested before it is added.
5. Go to **Buscar**, open a manga and start reading.

Requires Node.js 20.9 or newer.

## Deploy to Vercel

1. Push this repository to GitHub and import it in Vercel (or run `npx vercel`).
2. In the Vercel project, add the environment variable `KOMOREBI_PASSWORD` with a long passphrase.
3. Deploy. Open the site and sign in with that passphrase.

The password is required on Vercel: without it the app answers `503` and explains what to set. A public deployment would otherwise be an open image and scraping proxy that anyone could use on your quota. Locally, the password is optional.

The functions run in the `gru1` region (São Paulo), set in `vercel.json`. Some sites answer servers differently depending on where the request comes from; change the region there to try another one. The Hobby plan allows one region.

To use it on an iPhone, open the deployed site in Safari and choose **Share → Add to Home Screen**. iOS picks up the launch image and the icon only when the app is added: remove it and add it again after a change to them. Export your library first (**Ajustes → Exportar biblioteca**), because iOS can delete the app's data with it.

## What it can and cannot read

Repository sources are Android extensions (Kotlin APKs). A website cannot run them, so Komorebi reads sites with its own engines:

| Engine | Reads |
|--------|-------|
| MangaDex | mangadex.org, in the language of the source you add |
| InManga | inmanga.com |
| MangaOni | manga-oni.com |
| Madara | Sites built on the Madara WordPress theme |
| MangaThemesia | Sites built on the MangaThemesia / MangaReader theme |

When you add a source, Komorebi lists its manga, lists a manga's chapters and reads one chapter. Only a source that passes is installed; the others are marked in the catalog with the reason.

Limits you should expect:

- **Most catalog sources are not readable yet.** A probe of the 215 Spanish sites in the Keiyoushi index (2026-12-16) found 20 Madara-like sites, 12 MangaThemesia-like sites and 26 sites behind a bot challenge. The rest need an engine of their own.
- **Some sites block servers.** Sites behind Cloudflare challenges reject requests from Vercel. They are marked "Bloqueada por el sitio". InManga is one of them (checked 2026-12-17 from the default region and from `gru1`): it reads from a home connection and not from Vercel. MangaOni, NovelCool and LeerCapitulo answered Vercel on the same day.
- **Theme sites vary.** A site can customize its theme enough that some manga or chapters fail while others work.
- **Vercel Hobby quota.** Every cover and page goes through the image proxy and counts toward your data transfer.

## Your data

Favorites, reading progress and installed sources are stored in the browser (`localStorage`). Nothing is stored on the server.

- Each browser and device has its own library.
- **Ajustes → Exportar biblioteca** saves a JSON file; **Importar biblioteca** loads it on another device.
- Page shells, covers and the last answers of your sources are also kept on the device, so the app opens at once and shows manga you already opened without a connection. Signing out removes the shells and the answers.
- While you read, the current chapter and the next three are saved for reading without a connection. Chapters left behind are removed, and all of them together never pass 300 MB. Change how many, or delete them, in **Ajustes → Capítulos guardados**.
- Clearing the browser's site data removes the library. Export first.

## How it is built

| Path | Responsibility |
|------|----------------|
| `src/core/catalog` | Decodes the repository `index.pb` (gzip protobuf) |
| `src/core/engines` | The `SourceEngine` port, one file per engine, engine detection, the safe HTTP client |
| `src/core/library` | Favorites, progress and sources as pure functions over an immutable state |
| `src/core/chapters` | Which chapters stay saved on the device, and how names and dates are shown |
| `src/core/security` | URL safety checks (no private network addresses) and the access gate |
| `src/app/api` | Route handlers: repository, source (browse, search, manga, pages, detect), image proxy, access |
| `src/features` | One folder per screen: today, library, discover, sources, manga, reader, settings, access |
| `src/components` | Shared UI: shell, buttons, fields, feedback, covers, lists and shelves of manga |
| `src/proxy.ts` | Runs the access gate before every page and API route |
| `public/sw.js` | Service worker: opens the app from the device and refreshes it in the background; keeps the last 400 covers |
| `src/lib/view-motion.ts` | Motion between screens: covers that grow into their page, the reader opening and closing |
| `src/lib/series-store.ts` | How many chapters each manga has and its newest one, checked on opening for the followed manga |
| `src/lib/liquid-glass.ts` | WebGL glass that bends the cover behind it; `GlassOverImage` places it and falls back to a blur |
| `src/core/navigation` | Pages visited in the tab, so Back goes to the parent page and never into the reader |
| `src/core/brand` | Launch images and icons, drawn at build time |

`src/core` has no React or Next.js code and is covered by unit tests.

### Add an engine

1. Create `src/core/engines/<name>.ts` that exports a `SourceEngine` (see `types.ts`). Keep the parsing in exported pure functions and test them with small HTML or JSON fixtures.
2. Add its id to `ENGINE_IDS` in `types.ts` and register it in `registry.ts`.
3. Teach `detect.ts` to recognize the site: by host name in `KNOWN_HOSTS`, or by markup in `engineFromHtml`.
4. Add its label to `ENGINE_LABELS` in `src/features/sources/InstalledPanel.tsx`.

## Checks

```bash
npm test          # unit tests (Vitest)
npm run lint      # ESLint
npm run typecheck # TypeScript
npm run build     # production build
```

## Design

Apple-like and led by the covers: neutral surfaces, one red accent, glass controls that float over the content, and the system type (San Francisco for the interface, New York for titles). Tokens and glass live in `src/app/globals.css`, for light and dark themes and for the three papers of the reader. The page reaches the top of the screen, so every screen keeps something dark behind the clock, which iOS writes in white. The interface is in Spanish.
