# Journal

Working log for Sefaria Lens. Read it at the start of every session; add an entry at the end of every session (newest first). Keep entries short: what changed, what was decided and why, what is left.

## Current state

- **Version:** 1.1.0 (tag `v1.1.0`, released 2026-12-01 on GitHub: https://github.com/Archaejon/SefariaLens/releases/tag/v1.1.0). `main` is ahead of the release by the web version (unreleased as an exe; the only desktop-visible change is two hint strings). Codeberg still has only 1.0.10.
- **Web version:** live at https://archaejon.github.io/SefariaLens/, deployed from `main` by `.github/workflows/pages.yml` on every push. Built by `node tools/build-web.js` into `dist-web/` (git-ignored). Pages is enabled on the repository with GitHub Actions as the source.
- **Remotes:** `github` → https://github.com/Archaejon/SefariaLens (public, pushes work). `origin` → Codeberg `Archaejon/SefariaLens`; fetch and push fail from this machine with `Permission denied (publickey)`.
- **CI:** GitHub Actions (`.github/workflows/ci.yml`) runs a syntax check and the tests on every push to `main` and pull request; a `v<version>` tag also builds the portable exe on a Windows runner and publishes a GitHub release; a manual run builds the exe as a 7-day artifact. No secret needed. The Woodpecker file is kept for Codeberg.
- **Tests:** 269 passing, ESLint clean (`npm run lint`). This machine has no Node on the PATH (`.tools/node` and `node_modules/electron` are Windows binaries), so run both in Docker:
  `docker run --rm -v "$PWD":/app:ro -w /app node:22-bookworm-slim node --test test/*.test.js`
- **Pushing to GitHub:** the `github` remote uses the SSH host alias `github-sefarialens` (in `~/.ssh/config`), which selects the deploy key `~/.ssh/sefarialens_github_ed25519`. That key is a write deploy key on this one repository. The machine's other GitHub key belongs to a different repository and cannot push here.

## Open items

- Web version, not exercised: a real AI answer from the browser (no key or Ollama here; only the providers' CORS preflights were checked with curl, and OpenAI, Groq and OpenRouter accept them), Firefox and Safari, and a phone-width layout.
- Web version, known limits: the library cache is memory-only, so every reload refetches; the notebook shares localStorage's ~5 MB; a second tab's notebook view does not redraw when the first tab saves (its store reloads, so nothing is overwritten).
- The repository's About box has no link to the site; that is a repository setting, left for the owner.

- The release tool supports `--remote github`, but 1.1.0 was still bumped and tagged by hand: the script needs Node and git together, and this machine only has Node in a Docker image without git.
- Electron is pinned at `^33`, which dates from late 2024; check the current supported line and upgrade.
- Audit findings not addressed: `renderer/app.js` is one 2,400-line file with 49 `innerHTML` sites and no tests.
- Today's learning, the shortcuts and backup/restore were checked in the browser harness on 2026-12-01, not in the packaged app. The smoke test does not cover them. Notebook Save as file and Back up use the Electron Save dialog, which nothing has exercised.
- No README screenshot of the Today's learning panel.
- A large notebook backup could exceed the 20 MB cap in the Electron save-file handler.
- `withTranslit` and the `translit` RPC in `src/service.js` both hard-code the list of seven styles.
- Decide which remote is canonical. README, CONTRIBUTING and the release tools all point at Codeberg.
- `dist/` (980 MB of old exes) and `.tools/` (272 MB) are git-ignored local clutter.
- Notebook follow-ups: saving an AI-written answer was not exercised in the browser (no provider on this machine), only through the store tests; the packaged Electron app has not been run with the feature; no README screenshot.
- Product ideas, by value for effort: export to Markdown/PDF; offline pinning of works; Linux and macOS builds; stress marks in transliteration; semantic retrieval for Ask.

## Sessions

### 2026-12-02 — web version on GitHub Pages

- Asked to "host on my GitHub"; the owner chose a web version of the app over a landing page.
- The service layer now also runs in the page. `tools/build-web.js` is a small module-registry bundler (no dependency): it follows `require()` from `web/main.js`, maps `node:fs/path/crypto/os/net` to stand-ins in `web/`, and writes `dist-web/` with the renderer, the bundle as `service.js`, and an `index.html` whose CSP `connect-src` is widened to `https:` and localhost. `web/main.js` defines `window.sefariaLens`, so `renderer/bridge.js` is unchanged.
- Decisions: settings and notebook in localStorage, one entry per file, and a refused write throws so a note is never silently lost; the cache folder is refused so `Cache` stays in memory and the quota is left to the notebook; SHA-1 is written out because the callers need a hash synchronously; the bundle wraps `fetch` to drop `User-Agent`, `Content-Type` on GETs and the attribution headers outside OpenRouter, which would otherwise fail or add preflights; the Freebuff pipe provider is removed on the web; values crossing the bridge are `structuredClone`d as IPC would.
- Renderer: the two key-storage hints say "kept in this browser, not encrypted" on the web, and the Ollama hint explains `OLLAMA_ORIGINS`.
- `test/web.test.js` runs the bundle in a `vm` page (11 tests: SHA-1 against Node, persistence across a reload, quota refusal, headers, another tab's save). 269 tests, lint clean.
- Checked locally in the browser (reader, search, commentaries, word study, a note surviving a reload, Today's learning) and on the live site (app.info, calendar, search, no console errors). Commit `8a22e5e`; Pages enabled through Composio; CI and Pages runs both passed.

### 2026-12-01 — release 1.1.0

- Bumped `package.json`, the lockfile and the two README exe references, committed `Release 1.1.0` (`590c7d7`), tagged `v1.1.0` with the notes as the annotation, pushed both to `github`. Lint clean and 258 tests passing beforehand.
- The tag build passed, including the smoke test of the packaged app, and published `SefariaLens-1.1.0-portable.exe` (74.4 MB) with `SHA256SUMS.txt`; the digest GitHub reports matches the checksum file (`e7cdeb47…072ae9a8`).
- 1.1.0 carries the fix for the 1.0.11 search bug (refs with parentheses), so 1.0.11 is superseded.
- Still not exercised in the packaged app: Today's learning, the shortcuts, backup/restore and the Save dialogs. The exe was not downloaded or launched by hand.

### 2026-12-01 — review of the Cortex work, sidebar fix, push

- `main` was 20 commits ahead of GitHub with work from Cortex limbs that nobody had run in a browser. Read the whole diff, ran lint and the 258 tests, then checked it in the harness: Today's learning loads nine entries and opens them, `]` and `/` work in the reader, a notebook backup restores after the notebook is emptied, and a non-backup file is refused.
- Fixed one thing the browser showed: the sidebar split its spare height evenly, so Today's learning got a two-row scrolling slot. The sections now keep their height and the sidebar scrolls as one column (`renderer/styles.css`).
- Committed `test/schemas.test.js`, which the 2026-11-30 entry described but which was sitting untracked.
- Pushed everything to `github`. Not released: version is still 1.0.11, and 1.0.11 still carries the search bug for works with parentheses in their name, so 1.1.0 (or a 1.0.12) is the next step.
- Left alone: the Cortex worktree and branch `limb/claude-sonnet/t36y55xhpf` (an older version of the schemas test), and the Electron upgrade (33 → 45 is twelve major versions; it needs a branch and the CI smoke test, not an unattended change to `main`).

### 2026-11-30 — three small safe improvements

- `src/util.js`: `toSegments` now maps with `flattenNode` instead of an inline copy of it; comment added on `flattenNode`. No behaviour change.
- New `test/schemas.test.js`: `schemaFor` lookups and null cases, and every schema's `required` names exist in its `properties` (a typo would make a local model's grammar unsatisfiable).
- `test/util.test.js`: tests for `normQuery` and `estimateTokens`, which had none.
- Done through Cortex limbs; the local 7B model mangled the util test edit (dropped existing lines), so it was redone on Sonnet.

### 2026-11-26 — feature review via Cortex: calendar, shortcuts, backup, release remote

- Today's learning: a sidebar panel of Sefaria's calendar entries with a remembered Diaspora/Israel toggle (`Sefaria.calendars()`, RPC `calendar.today`, `test/calendar.test.js`). It lives in its own file, `renderer/calendar.js`, like `notebook.js`.
- Reader shortcuts: ← or [ and → or ] for the previous and next section, / for the reference field; ignored while typing in a field and outside the reader.
- Notebook backup and restore (`study.backup`, `study.restore`). Restore merges rather than replaces, because notes are irreplaceable.
- `npm run release` takes `--remote`. GitHub detection accepts SSH aliases because the project's remote is `github-sefarialens`.
- Recommended for merge, not released. Left: a manual check in the browser harness, then the 1.1 release.

### 2026-11-26 — notebook (bookmarks, notes, saved answers) for 1.1

- New store `src/study.js` → `notebook.json` in the app data folder, exposed as `study.list / savePassage / saveAnswer / setNote / remove / export`. One entry per passage ref holding both the bookmark flag and the note; an entry with neither is deleted. Atomic writes; an unreadable file is renamed aside, never overwritten. Limits: 5,000 entries, 10,000-character notes.
- New `renderer/notebook.js`, loaded before `app.js` and sharing its globals — the first piece of UI to live outside `app.js`. Reader: ☆ and ✎ per segment, inline note editor, note shown under the verse. Ask: Save to notebook (hidden for the no-model fallback) and per-source bookmark. Notebook view: filters, text filter, edit note, two-step remove, Copy as Markdown, open-with-focus on the saved verse.
- Decisions: a verse is keyed by its own ref (`segRefs`), a daf line by `<daf>:<n>`; export is clipboard-only for now; `commentaryControlsHtml` was split so the commentary button shares a row with the new tools.
- Checked in the browser harness (run in Docker via `.claude/launch.json`, which is git-ignored): bookmark, note, daf segment, notebook filters, edit, remove, focus-on-open, source bookmark, light theme. The same session confirmed the harness guard in a real browser (a `text/plain` POST gets 403, the page itself works).
- Committed as `ce7e89a` and pushed to `github`; not released. Version is still 1.0.11.

### 2026-11-25 — release 1.0.11

- Bumped `package.json`, the lockfile and the two README exe references by hand (the release script cannot push to GitHub yet), committed `Release 1.0.11` (`dd469fb`), tagged `v1.0.11` with the notes as the annotation, and pushed both to `github`.
- The tag build passed end to end, which was the one untested path of the workflow: tag check, Windows packaging, checksums, release. The release carries `SefariaLens-1.0.11-portable.exe` (74.4 MB) and `SHA256SUMS.txt`; the digest GitHub reports for the exe matches the checksum file (`28d29d70…2935645`).
- Not done: the exe itself was not downloaded or launched, so the packaged app has not been smoke-tested. It is unsigned, as before.
- Next in the proposed order: study persistence (bookmarks, notes, saved answers) as 1.1.

### 2026-11-25 — GitHub Actions

- Added `.github/workflows/ci.yml` (commit `05891f8`) and documented it in README and CONTRIBUTING. Chose a Windows runner for packaging so there is no Wine layer; release notes come from the tag annotation, as on Codeberg.
- Verified on GitHub with a manual run: `test` and `build-portable` both passed and the exe was kept as an artifact. That manual run cancelled the push build of the same commit, so the concurrency group now includes the event name.
- Left the release scripts alone: they are tied to Woodpecker's API (about 1,000 lines with tests), which is a separate piece of work.
- The project folder is now `/mnt/storage/Projects/Sefaria Lens` (was `Project 9`); `main` still matches `github/main` at `6a4a9db`.
- Proposed order of work from here: (1) done — GitHub Actions; (2) release 1.0.11; (3) study persistence — bookmarks, notes, saved answers — as the 1.1 feature, built as a new `src/study.js` store plus RPC methods; (4) calendar entry points; (5) split `renderer/app.js` by view, starting with whichever view the next feature touches.

### 2026-11-23 — hardening, commits, GitHub

- Fixed audit findings 1–5:
  - `tools/devserver.js`: `/rpc` and `/events` refuse requests unless the `Host` is the loopback server, any `Origin` is its own, and a POST is declared as JSON. Static paths are resolved inside `renderer/`. The server is now a `createDevServer` function that listens only when run directly.
  - `src/cache.js`: each cache directory is pruned once, five seconds after start — files older than 30 days, then the oldest beyond 5,000. Caches share one folder and the longest lifetime wins, so 24-hour Sefaria entries can sit on disk for up to 30 days (still treated as expired on read).
  - `src/settings.js`: `SEFARIA_LENS_*` environment overrides apply to the run and are not written to the settings file; a value set explicitly in Settings still replaces the override.
  - Docs: "seven" traditions in `package.json` and the README layout; missing modules listed.
  - New tests in `test/hardening.test.js`.
- Commits: `6a23c93` library search, `69c0f56` hardening. Made on a branch `search-and-hardening`, then fast-forwarded into `main`.
- Created the public GitHub repository `Archaejon/SefariaLens` through Composio, added a dedicated write deploy key, and pushed `main` and `v1.0.10`.
- Added this journal and `CLAUDE.md`, which tells each session to read and update it.

### 2026-11-19 — audit

- Audited the project: Electron study app over the Sefaria API, about 14.5k lines, no runtime dependencies, no build step. Electron side is sound (context isolation, no node integration, http(s)-only external links, key encrypted with `safeStorage`).
- Found a complete but uncommitted library-search feature in the working tree (Search view, category and work filters, paging, a fix for version titles containing parentheses).
- Eight findings; the five small ones were fixed on 2026-11-23, the other three are under Open items.
