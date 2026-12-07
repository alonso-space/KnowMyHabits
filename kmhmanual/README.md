# kmhmanual

Personal manual for KnowMyHabits: the commands and steps for running, backing up, restoring and deploying the app (Docker Compose, Postgres backups, LAN and internet deployment). It lives in its own folder and is independent from `frontend/` and `backend/`.

## Run it

```bash
npm install
npm run dev
```

Other scripts: `npm run build` (type-checks and builds to `dist/`), `npm run lint` and `npm run preview`.

## Edit the content

Everything is data in `src/content.ts`: a list of sections, and each section is a list of blocks (`text`, `code`, `commands`, `steps`, `note`, `table`, `problems`). To add a command, add an item to a `commands` block; to add a topic, add a section. The navigation and the page are generated from that list. Text between backticks is rendered as inline code.

Keep the manual in sync with the app: when a variable, port or command changes, update it here and in the root `README.md`.

## Deploy

The build uses a relative `base`, so the contents of `dist/` work from a server root or from a subpath such as GitHub Pages.
