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
