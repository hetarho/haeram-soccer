# Localization

All authored display copy is a translation resource, including errors, generated news, Canvas
labels, accessibility text and development tools. New copy in any language must use message IDs
and named parameters, with translations in every entry of the locale registry. Reuse existing
IDs. Keep complete sentences together; use `richMessage` in subscribed components or `LocalizedMessage` for inline React content.

`packages/contracts/src/source-messages.ts` is the canonical source resource. `message` emits
locale-independent source prose so game predicates and saves retain their meaning. Resolve it at
presentation boundaries with `displayMessage` when the ID is known, otherwise `localizeValue`; source-label components subscribe with
`useTextLocale`. Never read locale preferences in the simulation or translate user-entered names,
IDs, comparison operands or stored game facts. Use the shared number/date formatters.

Run `pnpm run validate:i18n` and `pnpm run lint`. Hardcoded Korean literals, raw JSX prose, missing
message keys, incomplete packs and mismatched parameters are errors. Do not add a baseline,
production-file exception or lint-disable to bypass them. Tests, comments and type-only domain
facts may contain source-language examples. See [web guidance](apps/web/AGENTS.md) and ARCH-32.

<!-- gusta:begin managed by gusta: do not edit inside this block (gusta-update rewrites it with "gusta agent-block"); write project rules outside it -->
## GUSTA

This project is built spec-first with GUSTA. `spec/` is the source of truth and code follows it.

- Start GUSTA work with `/gusta <request>` (`$gusta <request>` in Codex): it picks the skill. Implement only on a child branch.
- Do not change behavior covered by a `spec/ssot/` decision without updating the spec first. Never assume branch names: branch, push, deploy and version behavior comes from `spec/SETTINGS.md`.
- Never start a browser or run E2E/Playwright-style tests in this session — not one affected spec, not for evidence — and write no new E2E spec unless the task's acceptance names it. Automated E2E runs in CI only, at product stage production only; the single local path is `vibe check --heavy`, which the CLI allows at production alone.

<!-- gusta:end -->

# Release preparation

Before verifying and publishing a compatible patch, sync the latest main and run
`pnpm run release:prepare`. This prepares one explicit patch version across the root, all workspace
manifests and the engine, retaining the previous compatible rules label (SAVE-10). Include that
version in the verified candidate before `vibe push`; a later main sync requires preparing and
verifying the changed candidate again. The generic root-only automatic bump cannot prepare this
project's shared game version. Incompatible or non-patch releases require their own planned rules
boundary; this command does not infer one.

# Orchestrated agent providers

Default implementation workers to the provider running the orchestration session. Prefer another
enabled provider for independent review only when it has sufficient token and usage headroom,
relative to the provider that actually wrote the code. If the other provider is unavailable or
usage-limited, continue with a separate independent review session on the implementation provider;
no provider-exception approval is needed. The author must never review or approve their own work.

`spec/SETTINGS.md` enables Codex and Claude; its fixed fallback order does not select the current
orchestrator dynamically. For `gusta work run`, pass `--provider` for the orchestration provider
and `--reviewer-provider` for the available reviewer provider explicitly. Apply the same rule when
dispatching separate implementation and review sessions, and reselect the reviewer if the actual
worker provider or reviewer availability changes.
