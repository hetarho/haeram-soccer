# REVIEW agent-read-cost-261201
> st:converted@261201 | scope:packages/engine/src/signings.ts packages/contracts/src/schema.ts packages/engine/src/world.ts packages/engine/src/npc-market.ts packages/engine/src | at:a6c0a80 | base:ARCH@56

## summary

- A few large, frequently changed modules make agents read far more code than a task changes. Moving self-contained parts into cohesive files behind the existing entry modules cuts the reading without changing exports or behaviour (→ARCH-3, ARCH-4).

## findings

- F1 [o] P2 `packages/engine/src/signings.ts` (1,402 lines, 34 commits since 261110, 42 task touches, 45 agent whole-file reads in local transcripts): config, needs/verdicts/wages, shortlist and manager requests, money bar, director room-making and the director bid cycle share one file, so a bid-cycle task re-reads the unrelated regions ← every market task pays about 600–900 read lines where 400–550 would do →T1115
- F2 [o] P3 `packages/contracts/src/schema.ts:1615-1860` (2,527 lines, 40 commits, 57 task touches): the generic fast Zod parser and `zodParse` sit between the shapes and world validation, so a persisted-field task reads parser internals it never changes ← moving the parser to its own file removes about 250 lines from every schema read →T1116
- F3 [o] P3 `packages/engine/src/world.ts:436-582,627-773` (975 lines, 41 task touches): squad age spread and lineup selection are self-contained clusters inside the world generator ← a generation or lineup task reads about 680 or 150 lines instead of 975 →T1117
- F4 [o] P3 `packages/engine/src/npc-market.ts:104-231,467-745` (1,336 lines, highest Codex read volume): settlement ratings, move recording and listings/sell-down are top-level clusters beside the `npcMarket` closure ← about 400 lines leave the file every NPC market task opens →T1118
- F5 [?] P3 `packages/engine/src` (422 entries in one folder, no module map): engine tasks start with `ls` and exploratory greps; a maintained `MODULES.md` with an architecture test that fails when the map's file set drifts would replace that (estimated 2–6k tokens per engine task) ← adds a doc-maintenance obligation and a failing check to every task that adds or removes an engine module, so it changes the required verification scope: owner decision
- F6 [o] P3 `packages/contracts/src/schema.ts:1498-2272` (after T1116; 57 task touches): world validation and its consistency helpers are about 770 lines below the shapes, so a persisted-field task that only adds a shape reads them too ← moving them to their own file roughly halves every schema read; the two unpushed branches waiting in the shared gate change only `personCareer` (line 981) in this file →T1128

## notes

- Evidence (scout, snapshot a6c0a80): size × churn from `git log --since=2026-11-10`; `touches:` counts over active and done tasks; local Claude `Read` and Codex `sed` windows over about 20 days of transcripts. Reading savings are estimates, not per-task token measurements.
- Not proposed: `source-messages.ts` and the locale packs (agents grep IDs; reading cost is low); `types.ts`, `season.ts`, `client.ts`, `App.tsx`, `person-careers.ts` (owned by mn30's T1077/T1078/T1079/T1092/T1093); `host.ts` (gain about 260 of 1,484 lines); test-file splits (need test-time measurement first); splitting the `npcMarket` closure (needs a shared-state refactor, not a mechanical move).
- mn30's unpushed branch edits `signings.ts` (the `./person-careers` import and `noteSigning`) and `schema.ts:981` (`personCareer`): T1115 keeps `noteSigning` and that import in `signings.ts`, and T1116 moves only lines far from 981, so its later merge stays textual-trivial.
- Approval: si01 orchestrator under the owner's 261201 self-improve call (scope: performance, agent read cost, progression speed; run until 09:00 KST). F1–F4 are behaviour-preserving moves with exports unchanged and rollback by revert; F5 is parked for the owner.
