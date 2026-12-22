---
gusta-kind: review
---
# REVIEW academy-xi-261222
> st:converted@261222 | scope:packages/engine/src/academy.ts packages/engine/src/academy.test.ts apps/web/src/pages/club/ui packages/contracts/src/source-messages.ts apps/web/public/presentation/locales | at:df04fa2 | base:ARCH@57

## summary
- Show whether the selected prospect would break into the manager’s current starting eleven before the owner promotes him.

## findings
- F1 [o] P3 apps/web/src/pages/club/ui/PlaceActivities.tsx:127–170 and AcademyPanel.tsx:153–230 show potential and wages before promotion. packages/engine/src/academy.ts:364–382 already defines a graduate’s entry conditions. ← The owner cannot see whether a promising graduate would displace a current starter. →T1229

## notes
- Fun6hr21 product experiment 7. The owner requested six hours of gameplay improvements. Coordinator approval covers only the scope above. Omit this choice to roll back. No main or release change.
- Base df04fa2048cb6580a7d930edc8daf2343c43517c. Deadline 2026-12-21T20:48:08Z. About 68 minutes remained at adoption. Allow up to 55 minutes for implementation, review and final checks.
- Use fixed strong and weak graduate examples. Baseline shows no before and after selection. Require exact agreement of the projected XI and strength with promoting the same player on a detached copy, with the source unchanged.
- Compare the same deterministic examples once before and after on this checkout with the installed Node and pnpm toolchain. Report observable behavior, without claims about player preference or speed. Reject any simulation, persistence or unrelated change.
- Require focused unit coverage, ARCH-30 task checks, independent review and the coordinator's batch before saving. Browser checks and automated journeys are out of scope.
- T1229 result. Both base reviews lacked a preview. In the 14-player squad John Hayes changed the starting strength from 36 to 42. Bill Wheeler dropped out while another starter moved to another position. The weaker prospect left strength at 36. Both selections, including their order and strength, matched actual promotions on detached copies. Existing wages, actions and source state were preserved.
- Independent review by codex-fr07 of codex-fw07’s submission 54445007e133d5379065615ecd9a2c06fbda9879, approved in review 242984b5-ff5d-4659-aff4-2dcb0ea54b73.
- Verification. Two comparisons and 25 focused tests, 3,251 affected tests, types, lint, format, 12 locales, integration, spec lint and build passed. The full batch passed 4,909 tests with 3 skipped across 588 files with an isolated world cache.
- The coordinator ran `pnpm run verify:batch` on 176ea26aae4f46187fa820fa8d367f4635ff8594. The reviewed implementation and this integrated checkout have identical executable inputs. The following evidence update only touches this review document.
- Limits. This is a comparison against the current squad, without a guarantee of a future appearance. No browser or end-to-end checks. Actual enjoyment remains for the owner to judge.
