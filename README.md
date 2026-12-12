# Haeram Football Archives

A Korean, account-free football club owner game. Choose the owner's wealth tier and traits and a
takeover decade from 1930 to 2000; the world lives from 1930 up to that decade, then the owner buys
one existing club, runs it, watches its matches and keeps its history. Gameplay and saves run
locally in the browser; no API keys, database or login are required.

The language picker offers Korean (default), English, Spanish, Brazilian Portuguese, French,
German, Italian, Dutch, Turkish, Arabic, Japanese and Indonesian. Every pack translates every
message of the default pack (`pnpm run validate:i18n` enforces it); previously saved prose stays in
its original language. Language preferences persist in the browser independently of game saves.

Use the Node version in [.node-version](.node-version) and the pnpm version pinned by
`packageManager` in [package.json](package.json).

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

The development server uses <http://localhost:19500>. To serve the static production build at
<http://localhost:4173>:

```sh
pnpm run build
pnpm run preview
```

HTTPS or localhost is required for browser saving and exclusive-tab ownership. Export a
`.haeram-save.json` file to back up a career or move it between browsers or origins.

The [engine guide](packages/engine/README.md) shows how to run a seeded tournament without a
browser, reuse the scheduling and allocation helpers, and check a port of the random generator.

Current product rules and architecture are maintained in [spec/ssot/](spec/ssot/), with the
[architecture](spec/ssot/ARCH.md) defining dependency boundaries, deployment and verification.
[spec/STATE.md](spec/STATE.md) records current work, and completed task files retain
implementation history.

[artifacts/](artifacts/README.md) holds benchmark measurements and reproduction tools. Unimplemented
visual concepts may also be retained there; product plans and rules belong in `spec/`. Applied UI
captures, disposable logs, browser profiles and caches belong in ignored `.tmp/`.
Editable artwork and deployed resources remain under
`apps/web/design/` and `apps/web/public/`.

The development [design-system workbench](http://localhost:19500/design-system) previews real
components across registered themes. The
[shared design-system guide](apps/web/design/DESIGN-SYSTEM.md) retains reusable design lessons,
resource-authoring guidance and links to each theme's source notes, including the
[current Matchday Print control review](apps/web/design/controls-print/README.md).

Verification commands and their task, batch and CI scopes follow ARCH-22/23/30:

```sh
pnpm run typecheck
pnpm run lint
pnpm run format:check
pnpm run validate:catalogs
pnpm run validate:presentation
pnpm run validate:i18n
```

Install the pinned Playwright Chromium browser with `pnpm exec playwright install --with-deps chromium`
before full verification. `pnpm run verify` runs the complete local check sequence, including
Chromium browser journeys; `pnpm run verify:batch` runs no browser stage. The task and batch checks
are declared one by one in `scripts/verification-plan.json` (ARCH-30); `vibe check --tier task`
or `--tier batch` runs them and reuses each unchanged success. Storage and first-play measurements
run at the relevant gates with `pnpm run benchmark` and `pnpm run benchmark:browser`; their
reports are written under `artifacts/benchmarks/`.

The installed spec-management skills are project files, not an application dependency:

```sh
npx -y @haeram/gusta check
npx -y @haeram/gusta lint
```
