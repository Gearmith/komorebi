# Komorebi

A calm, personal manga reader that runs on Vercel, with an optional Supabase database. It reads MangaOni (manga-oni.com, in Spanish) and remembers your favorites and the page you were on.

## Quick path

1. Install and start it:

   ```bash
   npm install
   npm run dev
   ```

2. Open <http://localhost:3000>.
3. Go to **Buscar**, open a manga and start reading.

Requires Node.js 20.9 or newer.

## Deploy to Vercel

1. Push this repository to GitHub and import it in Vercel (or run `npx vercel`).
2. In the Vercel project, add the environment variable `KOMOREBI_PASSWORD` with a long passphrase.
3. Deploy. Open the site and sign in with that passphrase.

The password is required on Vercel: without it the app answers `503` and explains what to set. A public deployment would otherwise be an open image and scraping proxy that anyone could use on your quota. Locally, the password is optional.

The functions run in the `gru1` region (São Paulo), set in `vercel.json`. Some sites answer servers differently depending on where the request comes from; change the region there to try another one. The Hobby plan allows one region.

To use it on an iPhone, open the deployed site in Safari and choose **Share → Add to Home Screen**. iOS picks up the launch image and the icon only when the app is added: remove it and add it again after a change to them. Export your library first (**Ajustes → Exportar biblioteca**), because iOS can delete the app's data with it.

## Cloud copy and notices (optional)

Without this, the library stays on each device and everything else works.

1. Create a Supabase project, in São Paulo to be near the functions. Leave **Enable Data API** on.
2. In its **SQL Editor**, run [`supabase/schema.sql`](supabase/schema.sql).
3. Run `npx web-push generate-vapid-keys`. It prints the two keys for the notices.
4. Add these environment variables to the Vercel project and redeploy:

   | Variable | Value |
   |----------|-------|
   | `SUPABASE_URL` | Address of the Supabase project, `https://….supabase.co` |
   | `SUPABASE_SECRET_KEY` | A secret key of the project, `sb_secret_…`. Never the publishable one |
   | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | The keys of step 3 |
   | `KOMOREBI_CRON_SECRET` | A long random text of your own |

5. In the **SQL Editor**, run [`supabase/cron.sql`](supabase/cron.sql) with your address and the same cron secret. It looks for new chapters every two hours.
6. On the iPhone, open Komorebi from the home screen and turn on **Ajustes → Avisos → Capítulos nuevos**.

The first two variables are enough for the copy alone. Each run looks at 24 manga, the ones waiting longest first. A notice names the chapter and never its title.

## What it reads

MangaOni is the only source, built in: there is nothing to install. **Buscar** finds manga by name, or lists them by genre and status; the site does not combine both. It answers requests from Vercel and carries the long series in full (checked 2026-12-17).

- **One site.** If it closes or blocks Vercel, there is nothing to read until another engine takes its place; see [Change the source](#change-the-source).
- **Vercel Hobby quota.** Every cover and page goes through the image proxy and counts toward your data transfer.
- **Manga from other sites.** Komorebi used to read more sources. What you saved from them stays in the library; opening it offers to look for it in MangaOni or remove it.

## Your data

Favorites, reading progress and settings are stored in the browser (`localStorage`), so the app works without a connection.

- With a database, every device shares one library. Komorebi joins them on opening, on leaving and about 45 seconds after a change. The latest reading position of each manga wins, and what you remove on one device is removed on the others.
- Without a database, nothing is stored on the server and each device has its own library.
- **Ajustes → Exportar biblioteca** saves a JSON file; **Importar biblioteca** loads it on another device.
- Page shells, covers and the last answers of MangaOni are also kept on the device, so the app opens at once and shows manga you already opened without a connection. Signing out removes the shells and the answers.
- While you read, the current chapter and the next three are saved for reading without a connection. Chapters left behind are removed, and all of them together never pass 300 MB. Change how many, or delete them, in **Ajustes → Capítulos guardados**.
- Clearing the browser's site data removes the library from that device. With a database it comes back on the next opening; without one, export first.

## How it is built

| Path | Responsibility |
|------|----------------|
| `src/core/source` | The one source: its address and its key in the library |
| `src/core/engines` | The `SourceEngine` port, the MangaOni engine and the safe HTTP client |
| `src/core/library` | Favorites and progress as pure functions over an immutable state |
| `src/core/chapters` | Which chapters stay saved on the device, and how names and dates are shown |
| `src/core/security` | URL safety checks (no private network addresses) and the access gate |
| `src/app/api` | Route handlers: source (browse, search, manga, pages), library copy, notices, image proxy, access |
| `src/features` | One folder per screen: today, library, discover, manga, reader, settings, access |
| `src/components` | Shared UI: shell, buttons, fields, feedback, covers, lists and shelves of manga |
| `src/core/notices` | Which chapters are news and what the notice says |
| `src/lib/cloud-copy.ts` | Joins the library of the device with its copy; the rules are in `src/core/library/merge.ts` |
| `src/server` | Database, notices and image work, only for route handlers |
| `supabase` | Tables and the scheduled job |
| `src/proxy.ts` | Runs the access gate before every page and API route |
| `public/sw.js` | Service worker: opens the app from the device and refreshes it in the background; keeps the last 400 covers |
| `src/lib/view-motion.ts` | Motion between screens: covers that grow into their page, the reader opening and closing |
| `src/lib/series-store.ts` | How many chapters each manga has and its newest one, checked on opening for the followed manga |
| `src/lib/liquid-glass.ts` | WebGL glass that bends the cover behind it; `GlassOverImage` places it and falls back to a blur |
| `src/core/navigation` | Pages visited in the tab, so Back goes to the parent page and never into the reader |
| `src/core/brand` | Launch images and icons, drawn at build time |

`src/core` has no React or Next.js code and is covered by unit tests.

### Change the source

1. Create `src/core/engines/<name>.ts` that exports a `SourceEngine` (see `types.ts`). Keep the parsing in exported pure functions and test them with small HTML or JSON fixtures.
2. Point `src/core/source/source.ts` at the new site, with a new key.
3. Use the new engine in the routes of `src/app/api/source`.

## Checks

```bash
npm test          # unit tests (Vitest)
npm run lint      # ESLint
npm run typecheck # TypeScript
npm run build     # production build
```

## Design

Apple-like and led by the covers: neutral surfaces, one red accent, glass controls that float over the content, and the system type (San Francisco for the interface, New York for titles). Tokens and glass live in `src/app/globals.css`, for light and dark themes and for the three papers of the reader. `ClockStrip` gives the bar with the clock its color on each screen, because iOS 26 blurs the top of pages that do not. The interface is in Spanish.
