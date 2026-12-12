# REVIEW toolkit-boundaries-261212
> st:converted@261212 | scope:packages/engine tests/fixtures scripts/lib README.md | at:768b331 | base:ARCH@56

## summary
- Keep portable algorithms usable without starting the simulation. Extend the same result-preserving approach to costly scouting reads performed as the game advances.

## findings

- F1 [o] P2 `packages/engine/src/match/pitch.ts:1,24–40,78–99`: numeric consumers in script/cells.ts:3, match/record.ts:3 and match/baselines.ts:4 reach message data through the pitch labels. ← geometry should work without loading presentation resources →T1173
- F2 [o] P2 `packages/engine/src/primitives.ts:1–16`, `primitives.test.ts:5–10`, `packages/engine/src/index.ts:12–19`: stream replay compares the generator to itself and the package barrel loads full simulation systems. ← a future implementation needs exact portable vectors and a runnable example of using the small modules on their own →T1174
- F3 [o] P3 `packages/engine/src/scout-search.ts:249–253`, `personal-terms.ts:283`, `recruitment.ts:62–79`, `world.ts:550–572`: personal terms need one membership fact but may rebuild and pair a whole lineup. ← immutable slot values can sometimes decide membership without assembling the result →T1175
- F4 [o] P3 `packages/engine/src/director-signings.ts:223–234`, `mediation.ts:57–75`, `signings.ts:118–141`: each periodic mediation check resolves the shortlist before determining whether any request needs a pick. ← a covered or empty list may pay for a complete market search →T1176

## notes
- Proposal packets from Codex scout_reuse (F1–F2) and scout_simulation_cost (F3–F4) at 768b3318a08b3ece1455c44525fb6dd2fda2f42f. The tk12 coordinator confirmed source evidence and no conflicting task or PR. The owner directly delegated bounded internal improvements until 23:00 KST on 261212. No new package API, gameplay, save, catalog, display, precision, verification or deployment policy.
- The message dependency reaches 551,526 source bytes through packages/contracts/src/messages.ts:1. This is a graph observation, not a bundle size claim. Portable contract tests cover game facts but not an independent sequence of raw generator words. T1171 and the planned scheduling and shuffle leaves must land first.
- The T1085 README at lines 21–25 and 33–58 measured 74% in search on ordinary days before reducing XI recomputation. Reuse of the fit matrix is already present. The new question is whether we can avoid constructing a lineup at all when only a boolean is read. Check the strict greedy order in lineup.ts:75–121. Initial market search timing matters for the world-keyed cache in scout-search.ts:340–358. No historical estimate counts as a current win.
- Approve F1 after the playback changes for three message-independent consumers with exact geometry parity. Approve F2 after F1 for cross-checked raw random words and one small reproducible simulation built from internal modules. No new runtime exports, dependencies or tooling commands in manifests.
- F3 and F4 are conditional. Measure separately and in order after the other engine edits. Confirm counted work first. Compare each with the immediate retained tree on Node 24.22.1 via scripts/perf/ab.mjs day, seed perf-261027, four processes with 60 days and no warm-up. Require equal world and focused output hashes, an ordinary-day CPU 95% upper ratio bound below one and no clear regression on own match days. Drop uncertain or inconsistent variants. Do not defer search if it changes any subsequent reads. No cache policy changes.
- Use the linked task touches and ARCH-30 verification plus independent review for every submission. A maximum of 60 minutes per unit and 15 minutes per command, serializing heavy checks and measurements. Reserve the last 90 minutes for the shared host. Preserve accepted work separately from declined experiments. Rollback is per task.
