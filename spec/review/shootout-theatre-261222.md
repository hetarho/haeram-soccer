---
gusta-kind: review
---
# REVIEW shootout-theatre-261222
> st:converted@261222 | scope:apps/web/src/features/match-viewer/lib apps/web/src/features/match-viewer/ui apps/web/src/pages/journal/ui packages/contracts/src/source-messages.ts apps/web/public/presentation/locales | at:df04fa2 | base:ARCH@57

## summary
- Let the owner experience the decisive kicks in order without seeing the winner in advance.

## findings
- F1 [o] P3 packages/engine/src/script/write.ts:1519–1548 records each kick. packages/engine/src/staging/frames.ts:134–137 skips period five. apps/web/src/features/match-viewer/ui/Pitch.tsx:330–338 ends on the last staged frame while :416–418,1403–1410 can show the recorded winner. ← The deciding sequence is lost at the point of highest suspense. →T1227

## notes
- Fun6hr21 product experiment 5. The owner requested six hours of gameplay improvements. Coordinator approval covers only the scope above. Omit this choice to roll back. No main or release change.
- Base df04fa2048cb6580a7d930edc8daf2343c43517c. Deadline 2026-12-21T20:48:08Z. About 144 minutes remained at adoption. Allow up to 70 minutes for implementation, review and final checks.
- Use a complete six-kick 3–0 clinch and a 12-kick sudden death with a distinct second-leg score. Compare zero staged kicks to exactly six and twelve accessible reveals in order. Require zero early result markers, one finish and an unchanged ordinary score.
- Compare the same deterministic examples once before and after on this checkout with the installed Node and pnpm toolchain. Report observable behavior, without claims about player preference or speed. Reject any simulation, persistence or unrelated change.
- Require focused unit coverage, ARCH-30 task checks, independent review and the coordinator's batch before saving. Browser checks and automated journeys are out of scope.
- T1227 result. The former callback fired after the final extra-time goal cue with no kicks to reveal. It now waits through six kicks in a 3–0 decision or twelve in a 5–6 sudden-death loss, unless explicitly skipped. A 1–0 second-leg win and shoot-out defeat remain distinct. Pressure cues depend on revealed results alone.
- Independent review by codex-fr05 of codex-fw05’s submission 3961f3445bb183c5473db086f516c28aa78ea688, approved in review cb36db46-f162-40f4-ba4c-07bed80886b4.
- Verification. 106 focused tests, 3,263 affected tests, types, lint, format, 12 locales, integration, spec lint and build passed. The full batch passed 4,921 tests with 3 skipped in 589 files using an isolated world cache.
- The coordinator ran `pnpm run verify:batch` on 6b4b678afdc740c98c35d4d6b1f1e345ac588835. The reviewed implementation and this integrated checkout have identical executable inputs. The following evidence update only touches this review document.
- Limits. The kick sequence requires a consistent staged live script. Other records use the score. Layout and accessibility checks used components and code only. No browser or end-to-end checks. Actual enjoyment remains for the owner to judge.
