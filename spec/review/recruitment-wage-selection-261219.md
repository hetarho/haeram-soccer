# REVIEW recruitment-wage-selection-261219
> st:converted@261219 | scope:apps/web/src/pages/club/ui/RecruitmentDesk.tsx apps/web/src/pages/club/ui/RecruitmentDesk.test.ts | at:526b430 | base:ARCH@57

## summary
- Keep the chosen wage step when opening a permanent transfer bid for the same candidate.

## findings
- F1 [o] P2 apps/web/src/pages/club/ui/RecruitmentDesk.tsx:942-948 resets wageStep after the owner chooses 200% in the detail panel at lines 2076-2091. The bid then uses 100% at lines 758-762,1912-1918. In RecruitmentDesk.test.ts:626-663 the expected acceptance chance changes from 90% to 40%. ← WEB-74 keeps a draft during the same task and CLUB-53 defines the selected wage offer. →T1199

## notes
- The owner invoked gusta-yammy for five hours at product scope. The coordinator approves this bounded experiment for candidate 3 only. Base 526b430dabc2b838e732b135044b0c60c509c612, deadline 2026-12-19T14:44:39Z. No release or integration into main without selection.
- Time budget at approval is about 232 minutes. Allow up to 50 minutes for this attempt including review and the batch gate.
- On the existing four-step fixture, select 200%, open the same permanent bid, check for the 90% chance and wage 2 on the actual command. Require 100% by default on a new player. Reject another player's or world's retained choice.
- Exercise the existing guarded submission and loan/free-agent paths. Require deterministic unit coverage, ARCH-30 gates and independent review. Roll back independently.
- T1199 result. The four-step fixture selected 200% on the scout report. Previously the dialog reverted to 100%, showed 40% and submitted wage 1. After the change the dialog shows 90% and submits wage 2 while opening at the asking fee. 52 focused and 95 affected tests passed.
- Independent review by codex-yr03 of codex-yw03's submission b47473e8a277dadb7f3af0013317875bbd342ec3. Approved in review 66a670e5-3413-4063-a743-c99909b40055. The selection is reset on a new player or game, with loan, free-agent and stale-quote paths unchanged.
- ARCH-30 task checks including lint and i18n passed. The integrated candidate passed spec lint, affected tests and pnpm run verify:batch with 4864 tests passed, 3 skipped in the unchanged build.tradeoffs.test.ts suite, 0 failures in 572.896 s.
- Remaining limits. Covered by deterministic UI tests. No browser or E2E run. This proposal does not change later counteroffer reviews.
- The following verified candidate commit precedes this Markdown-only record: 3792535e0543a0068572f3683945fd3868458789. No executable input changed after verification.
