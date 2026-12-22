# Promptuary Notes

Quick notes with headings, lists, tasks and code: [notes.promptuary.in](https://notes.promptuary.in).
Part of [Promptuary](https://promptuary.in). Notes are saved in your browser; nothing is uploaded.

```bash
npm install
npm run dev                      # http://localhost:3000
npm run lint && npm run typecheck && npm test
npm run build && npm run check   # static export to out/, then real-Chrome checks
```

- Next.js static export, Tailwind v4 with the Promptuary tokens (`src/styles/`), TipTap editor, IconPark icons through `src/icons.tsx`.
- Storage is in `src/lib/notes.ts`. Keys: `notes-list`, `notes-content-<id>`, `tt-theme`, `notes-contrast`. Don't rename them: they hold people's notes.
- Every release needs a version bump in `package.json` and an entry in `src/lib/releases.ts`.
- Pushing to `main` deploys to GitHub Pages. Domain: `public/CNAME`.
