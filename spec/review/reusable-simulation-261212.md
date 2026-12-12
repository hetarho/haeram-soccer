# REVIEW reusable-simulation-261212
> st:converted@261212 | scope:packages/engine/src | at:d8ae178 | base:ARCH@56

## summary
- Give the engine reusable scheduling, shuffling, money and coordinate operations without exposing a new API. Check how much work a watched match repeats when the same action has already produced its events.

## findings

- F1 [o] P2 `league-fixtures.ts:20–44`, `europe.ts:130–147`: domestic and European groups implement the same circle schedule and rotate an array every round. ← different bye handling or slot numbering would change fixture identities →T1168
- F2 [o] P2 `squad-spread.ts:11–20`, `styles.ts:232–239`, `knockout.ts:38–48`, `design-studio.ts:47–57`: four descending Fisher–Yates loops consume the same uniform sequence. ← changing a draw in just one path alters downstream game facts →T1169
- F3 [o] P2 `club-budget.ts:24–126,165–185,251–264`, `fan-mood.ts:159–185`: the budget classifies each included entry up to 17 times and two owner totals implementations scan the same inputs four times each. ← office reads and end-of-season records can use the same exact money arithmetic while selecting their own facts →T1170
- F4 [o] P3 `match/pitch.ts:138–143`, `match/motion.ts:10–14,33–36`, `staging/frame-events.ts:11,148–149,185–186`: three conversions give the same unmirrored playback units. ← formation and staging positions, velocities and events depend on the same pitch dimensions →T1171
- F5 [o] P2 `staging/frames.ts:103–134,320`, `staging/frame-clock.ts:78–89`, `staging/frame-events.ts:55–115,158,187`: every 60-second step processes prior beats again even though staging.ts:80–90 only returns new events. ← repeated grouping and commentary work grows through the watched match →T1172

## notes
- Paths are relative to packages/engine/src. Codex scouts scout_toolkit (F1–F3) and scout_presentation (F4–F5) reported on d8ae1787a91ae43d34fc1f88373b74f859a9977c in tk12. The coordinator verified the ranges and existing exclusions. F1 is downstream of T1163 grouping. F4 and F5 share frame-events and must run in order. None overlaps the remaining attribution edits, open PRs or other owners.
- The same delegated local engine improvement run ends at 23:00 KST on 261212. Keep the existing game API, saved facts, catalogs, random streams, result and presentation, arithmetic order and verification scope. No persistent policy, new package, remote release outside SETTINGS or deployment.
- Prior evidence is structural. The group sizes come from packages/catalogs/src/index.ts:41–154. The budget rule count is 16, and apps/web/src/runtime/officeRead.ts:115–117 reads budgets and owner flows together. T838 scripted-model-release.md:87 measured all staging rather than commentary. T837 scripted-match-throughput.md:76–85 did not test incremental beat presentation. No past timing is the baseline for these changes.
- F1–F4 approvals require parity first. The targets are one rotation-free schedule, one injected shuffle, one classification per eligible transaction and one owner scan per requested projection, and one unmirrored point conversion. No time claim follows from these structural targets. T1171 includes a fixed staged-output comparison.
- F5 is conditional on separately observing repeated work with bounded input. Compare the immediate pre-task baseline and one optimized variant via scripts/perf/ab.mjs, Node 24.22.1, perf-261027. Full staging is primary, 6 processes with 2 measured repetitions and 1 warm-up each. Use staging-first for startup and parity. Require identical first-minute and full hashes, no startup regression outside noise, and an ARCH-34 full CPU ratio with 95% upper bound below 1. Otherwise discard and retain the evidence.
- Per-finding scopes, preservation conditions and verification are in the linked tasks. Each has a 60-minute ceiling, 15 minutes per command. Avoid other heavy checks during timings. Require ARCH-30 checks, independent submission review and one final shared batch. Preserve 90 minutes for the host. A failing unit can be dropped on its own.
