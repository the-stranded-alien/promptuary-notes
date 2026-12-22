@AGENTS.md

# Promptuary Notes

Quick notes at notes.promptuary.in. Colour: amber. Next.js static export, TipTap editor, Tailwind v4.
Follow `../CLAUDE.md` and the `promptuary` skill at the root. This app is one of its examples, so keep it tidy.

- **Saved data** is in localStorage, all through `src/lib/notes.ts`. These names can't change, because they hold people's notes: `notes-list`, `notes-content-<id>`. Also in use: `tt-theme`, `notes-contrast` (`src/lib/look.ts`, and the script in `src/app/layout.tsx`: change both), `notes-last-version`, `notes-last-backup`, `notes-unreadable-<id>`, `notes-list-unreadable`.
- **Backups** say `"app": "Promptuary Notes", "version": 1`. Old ones, and a copy of the old site's storage, must always restore.
- Anything that removes or changes notes takes `keep(ids)` first, so Undo can `putBack` exactly what was there.
- **Offline:** `scripts/offline.mjs` runs after the build and writes `out/sw.js` from `src/sw.js`.
- Dialogs use `Dialog`, `Confirm` or `useModal` from `src/components/ui.tsx`. New actions also go in the `commands` list in `NotesApp.tsx`; new features and shortcuts in `HelpDialog.tsx`.
- Release: bump `package.json`, and `APP_VERSION` and `RELEASES` in `src/lib/releases.ts` (four notes at most).
- Before calling anything done: `npm run lint && npm run typecheck && npm test && npm run build && npm run check`, then look at `e2e/out/`.
