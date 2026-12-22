# Komorebi — Apple feel
Objective: a more beautiful, animated app and chapters kept on the phone within a limit. Branch: `feat/apple-feel` (from `main`). Delivery strategy: `ask-on-risk`; push and PR are human decisions. Test runner: `npm test`; checks: `npm run lint`, `npm run typecheck`, `npm run build`.

## Specs
- S1: Library shows the last manga as a large card with its progress; the first "continue" cover is no longer stuck to the edge.
- S2: The manga page uses its blurred cover as atmosphere, with the title beside the cover.
- S3: "siento que le faltan animaciones" — a cover grows into its page and back, the reader opens and closes with depth, covers fade in, controls answer to the touch. Personality: "Algo como lo que haria apple". Reduced motion is respected.
- S4: Discover uses fewer rows before the covers.
- S5: "obviamente hay que hacer algo con el guardar para no llenar el cel de capitulos" — chapters are kept on the phone for reading without a connection, with a size limit and automatic removal.
- S6: Interface in Spanish ("Sí, a español").

## Tasks
- T1 (S5): saved chapters: policy, storage, service worker, reader, settings. Route: inline. Status: done.
- T2 (S1–S4, S6): screens, motion and Spanish text. Route: inline. Status: done.

## Log
- L1 (2026-12-22, user verbatim): "Sabes que si, me gusta, siento que le faltan animaciones. Empieza con las que mejor te parezcan, podemos hacerlas todas, obviamente hay que hacer algo con el guardar para no llenar el cel de capitulos."
- L2 (2026-12-22, user answers): reads alone, "tanto sesiones cortas como largas"; personality "Algo como lo que haria apple. No se si se entiende"; interface in Spanish.
- L3 (2026-12-22): the Engram mirror is pending; auto mode could not review the memory call.
- L4 (2026-12-22, evidence): policy tests RED (7 failing) then GREEN; 199 tests, lint, typecheck and build clean. In Chrome at 393x852, with live MangaOni data: the cover grows into its page and returns to its card with the scroll kept (y=260); the reader opens and closes with depth; with reduced motion there is no transition. Four chapters saved (24 MB); moving one chapter ahead removed the one left behind and the stored files matched the list (87 of 87). With the server stopped, a saved chapter and the library open. Not checked: a real iPhone; the 300 MB limit in the browser (covered by unit tests only).
- Risk: item 6 (the motion and the service worker have no committed automated test).
- L5 (2026-12-22, user verbatim): "Noto como parpadeo en algunas cosas"; "el logo se mueve antes de mostrar la biblioteca"; "cuando paso al episodio siguiente no va a la primera pagina, se queda en la ultima"; "ensaya lo del webGL". Branch `fix/flicker`: entrances replayed on every return (opacity 0 for 250-490 ms on 5 of 6 paths, steady after the fix); launch mark aligned with the iOS image; a simulated 120 ms flick left the next chapter on its last page and marked it as read, and no longer does. Branch `feat/liquid-glass`, on top of it: WebGL glass on the continue card, a trial. Checked in Chrome only.
