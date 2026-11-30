# REVIEW progression-speed-261201
> st:converted@261201 | scope:apps/web/src/runtime/store.ts apps/web/src/runtime/progression.ts apps/web/src/runtime/host.ts packages/engine/src/season.ts | at:a6c0a80 | base:ARCH@56

## summary

- At the MAX pace (WEB r236) a shown day has a 10 ms budget. Round days bound the rate (about 340 ms engine-only for an own match day), and ordinary days cost about 4–9 ms of Host projection and publish plus an unmeasured main-thread render. Three result-identical changes take fixed per-day overhead off the critical path (→ARCH-5, ARCH-34).

## findings

- F1 [o] P2 `apps/web/src/runtime/store.ts:61-63` `publish` with `withoutStoppedReads` (`:42-47`): while the clock runs every publish strips the stopped reads again and builds a new `view` and `view.world`, so an automatic day's four emits (client.ts:641, :668, :653, :586) re-render about 18 raw `state.view?.world` subscribers four times instead of once ← render work on the main thread grows with every pace step and competes with the next day's reply →T1119
- F2 [o] P2 `apps/web/src/runtime/progression.ts:837-890` `tick`/`compute`: `reveal()` publishes the due day (React renders it synchronously in a microtask) before `compute()` posts the next day's request, so the engine worker idles through every shown day's render whenever it is the bottleneck — always at MAX, at x10 after a round day empties the buffer ← engine time and render time add up instead of overlapping →T1120
- F3 [?] P3 `packages/engine/src/season.ts:1124-1146` `prepareRound`: helpers share a world round only when our club has a fixture, so a league's bye rounds (4–12 a season by division size) run the whole round on the engine worker ← estimated 0.5–1.5 s a season, unmeasured; ARCH-6 says helpers join "on a day with our league fixture", so this changes an architecture decision: owner decision
- F4 [o] P3 `apps/web/src/runtime/host.ts:1415-1418`: every one-day automatic step reaches `n % 14 === 0`, posts a progress reply (the client re-arms its silence timers) and yields on `setTimeout(0)` before the real reply ← about 1 ms a day of pure overhead, which matters against MAX's 10 ms budget →T1121

## notes

- Evidence (scout, snapshot a6c0a80, Apple Silicon, load 7–19 from another session so indicative only): `profile.mjs --workload view` 40 days after 6 warm days, 3,351 ms total; a per-day driver over 60 days in alternating order — ordinary days engine median 0.2 ms vs Host 6.6–7.2 ms (Host `publish` about 6.8 ms: projection 3.2 ms with the `clubs.map` at host.ts:1056 about 1.5 ms, `ViewPublisher.publish` about 3.5 ms mostly `partText` stringify); own match days about 340 ms engine, 350–360 ms Host; NPC market days 110–190 ms. F1 identity check: 4 publishes while running gave 4 notifications with a new world identity, 1 while stopped.
- The main-thread render cost per day has not been measured (no browser in the scout); F1 and F2 rest on code reading plus deterministic checks, and their wall-clock effect needs a browser trace.
- Not proposed: the `partText` stringify cut (rejected in game-runtime-speed F9); `recentClubResults` and news totals (benchmark-world artefacts); aggregate micro-cuts (T941/T983); save scheduling (T1077).
- A 60 Hz screen paints every 16.7 ms, so at MAX some shown days are never painted; every day is still stepped with its stops, notices and records.
- Approval: si01 orchestrator under the owner's 261201 self-improve call (performance and progression speed, run until 09:00 KST). F1, F2 and F4 change no simulation input or order of engine commands; rollback by revert. F2 waits for T1114 (same file).
