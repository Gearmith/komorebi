# Native design

Objective: rebuild the interface after the design the owner supplied ("App de manga al estilo Apple": Pantallas, Estados, Especificación). Branch `feat/native-design`, from `main`. Delivery: ask-on-risk; the owner opens the pull request. Tests: `npx vitest run`, `npx tsc --noEmit`, `npx eslint src`.

## Specs

- S1. "haz lo mas parecido que se pueda al diseno que te mande". The measures, colors, glass and motion are those of the specification pages.
- S2. San Francisco for the interface and New York for titles, both from the system: "me gusta que se sienta nativa".
- S3. Navigation: Hoy, Biblioteca and Buscar in a floating bar; Ajustes from Hoy, and Fuentes from Ajustes.
- S4. Hoy: the last manga as a full-width cover with the glass pane, then new chapters of followed manga and what the source updated.
- S5. Biblioteca: continue reading, favorites and all series, with how many chapters were read.
- S6. Serie: tinted with its cover; titles of unread chapters hidden until asked for.
- S7. Reader: glass controls, paper (white, warm, night), end of chapter with the way to the next one.
- S8. States: loading, empty, offline, error, already read.
- S9. Nothing the app did before is lost: export and import, saved chapters, adult sources, access, repositories, marking chapters as read.

Decisions told to the owner: no chapter finishing date, no "Cambiar fuente", the "already read" notice is small and leaves by itself.

## Tasks

- [x] T1 (S4, S5, S6, S7) Rules with tests: chapter names, dates, series digests, settings. Inline.
- [x] T2 (S1, S2, S3) Tokens, glass, shell, status bar, launch mark. Inline.
- [x] T3 (S4, S5) Hoy and Biblioteca. Inline.
- [x] T4 (S3, S6, S8) Buscar, Serie, Ajustes, Fuentes. Inline.
- [x] T5 (S7, S8) Reader. Inline.
- [x] T6 Visual check in both themes and docs. Inline.

## Log

- L1 (2026-12-22, owner, verbatim): "Esta perfecto, me gusta que se sienta nativa, haz lo mas parecido que se pueda al diseno que te mande". Later: "Listo, apenas revises empieza a desarrollar, gracias".
- 2026-12-22. All tasks done inline. RED seen for T1 before the code. 217 unit tests, types, lint and build pass. In Chrome at 393x852 with the safe areas of the phone: every screen compared with the design in both themes; next chapter, resume on the saved page, launch mark, covers offline and flicker checked again.
- Found and fixed while checking: the end of the chapter is taller than the screen, so jumping to it did not mark the chapter as read.
- Pending: Engram mirror. Real iPhone check of the status bar, glass and the pull to the next chapter.
- 2026-12-22. iPhone video: when a card on Hoy opened its manga, the cover and the clock veil vanished for two frames. Only the masked elements did, so Hoy no longer uses masks. Not yet confirmed on the phone.
- 2026-12-22, owner, verbatim: "Bien la barra blanca en la hora, problema, quedo borroso el hoy y el boton de ajustes". Cause: with `black-translucent` iOS 26 always blurs about the first 105pt. Changed to the default bar, colored by `ClockStrip` (rules read in github.com/rexdotsh/ios-pwa-top-blur). The icon must be added again. Not yet confirmed on the phone.
- 2026-12-22, owner, verbatim: "encontremosle un nuevo uso a la seccion que hoy dice recien actualizados". Agreed: Hoy shows only the owner's manga, in three sections: Capítulos nuevos, También estás leyendo (opens the reader where it was left), Para empezar (favorites never opened). The owner wants more adjustments gathered on this branch before publishing, to add the icon again only once.
- 2026-12-22, owner, verbatim: "Si, sigue con marcar anteriores como leídos". Serie offers it for the chapter in progress in the panel, and in a notice after checking any other chapter by hand. Both can be undone for 8 seconds. "Earlier" follows the order of the list, not the chapter number.
