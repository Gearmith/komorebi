# Komorebi — v1
Objective: personal manga reader deployable on Vercel alone (Next.js 16 + TypeScript), reading Keiyoushi-format source repositories through native TypeScript source engines. Branch: `feature/v1`. Delivery strategy: `ask-on-risk` (forecast ~3,500 authored lines; push/PR are human decisions). Test runner: `npm test` (Vitest); checks: `npm run lint`, `npm run build`.

## Specs
- S1: "Poder agregar repositorios de fuentes." — Add a repository by the URL of a Keiyoushi-format `index.pb` (gzip protobuf). Reference: https://github.com/keiyoushi/extensions/raw/repo/index.pb. The repository's sources are listed in a catalog.
- S2: "Poder agregar fuentes." — Install sources from a repository catalog and add a manual source (name, base URL, language).
- S3: "Poder marcar mangas como favoritos." — Favorite/unfavorite a manga; the library lists favorites.
- S4: "Que la app recuerde donde iba viendo cada uno de mis mangas." — Persist per-manga progress (chapter and page); reopening resumes there; the library offers continue-reading.
- S5: "haz lo posible para que lo podamos desplegar solo con vercel, yo no quiero hacer negocio de esto, solo quiero poder usarlo yo." — No extra server: UI and API run on Vercel (Hobby). Assumption: favorites/progress live in the browser (localStorage) with export/import; cross-device sync is out of scope for v1. Assumption: because the deployment is public and only the owner should use it, an optional password (`KOMOREBI_PASSWORD`) gates the app and its proxy endpoints.
- S6 (verified constraint): Keiyoushi extensions are Android APKs (Kotlin) and cannot run on Vercel. v1 reads through native engines: MangaDex, InManga, and the Madara and MangaThemesia site families. Engine compatibility is detected when a source is installed and shown before the user searches; sources without an engine are listed but marked not supported.
- S7: "Crea un nuevo proyecto para esto intenta seguir las normas de UI/UX y ademas usa el estilo de diseno minimalismo calido." — New project; warm-minimalism design system (warm neutrals, terracotta accent, serif display + sans body), accessible (contrast 4.5:1, keyboard focus, 44px targets, reduced motion), responsive 375–1440px, light and dark.
- S8 (user feedback on the previous attempt): "tengo un inconveniente con el tema de las imagenes" — Covers and pages load through a server-side image proxy that sends the source's Referer and a browser User-Agent.

## Tasks
- T1 (S1): Keiyoushi `index.pb` decoder + `/api/repo`. Route: inline. Status: pending.
- T2 (S6, S8): Engine port, safe HTTP client, MangaDex, InManga, Madara, MangaThemesia, engine detection, `/api/engine/*`, `/api/img`. Route: inline. Status: pending.
- T3 (S1–S4): Library domain (repositories, installed sources, favorites, progress, read chapters, export/import) + localStorage adapter. Route: inline. Status: pending.
- T4 (S1–S4, S7): Design system and UI: shell, Library, Discover, Sources, Manga detail, Reader, Settings. Route: inline. Status: pending.
- T5 (S5): Password gate (`proxy.ts`, `/api/access`, login page). Route: inline. Status: pending. Risk: item 2 (auth) — own commit, independent verifier.
- T6 (S5): README (run, deploy to Vercel, iPhone, limits), full verification, close. Route: inline. Status: pending.

## Log
- L1 (2026-12-16, user verbatim): "Hola, quiero que hagamos una aplicacion usando RUST. Basicamente lo que quiero para la aplicacion es un manga viewer que pueda usar el repositorio para obtener las fuentes. Y de alli obtener los animes tambien. Quiero: - Poder agregar repositorios de fuentes. - Poder agregar fuentes. - Poder marcar mangas como favoritos. - Que la app recuerde donde iba viendo cada uno de mis mangas. Como referencia hay varios proyectos en github que me gustaria que revisaras. Repositorio de fuentes: https://github.com/keiyoushi/extensions/raw/repo/index.pb Proyecto de referencia: https://github.com/mihonapp/mihon Hazme una version inicial, es posible que sea web, si no entonces hagamos que sea un instalable y despues miramos como lo ponemos en iphone." + "Crea un nuevo proyecto para esto intenta seguir las normas de UI/UX y ademas usa el estilo de diseno minimalismo calido."
- L2 (2026-12-16, user verbatim, on the Rust limitation): "Usemos entonces otro lenguaje de programacion, cual me recomiendas para lo que estoy pidiendo?"
- L3 (2026-12-16, user verbatim): "Es que necesito que la app sea standalone para yo poder despues desplegarla en vercel o similar. No quiero solo poder usarla cuando este en el mismo sitio que el servidor"
- L4 (2026-12-16, user verbatim, after free-hosting options were presented): "No, entonces haz lo posible para que lo podamos desplegar solo con vercel, yo no quiero hacer negocio de esto, solo quiero poder usarlo yo."
- L5 (2026-12-16, decision): Stack Next.js 16.5 (App Router, route handlers as Vercel functions) + TypeScript + Tailwind 4. Rejected: Suwayomi-Server sidecar (runs every Keiyoushi APK but needs an always-on JVM container, which Vercel cannot host). Prior attempt `../tsuki-reader` (Rust) is left untouched; its verified `index.pb` field layout and InManga endpoints are reused as evidence.
- L6 (2026-12-16, route): inline for all tasks; units are sequentially dependent (decoder → engines → library → UI), no Writer trigger.
