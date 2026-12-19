# REVIEW counteroffer-wage-261219
> st:converted@261219 | scope:apps/web/src/shared/routing/bidFacts.ts apps/web/src/shared/routing/bidFacts.test.ts apps/web/src/pages/club/ui/EventCenter.test.ts packages/engine/src/step-wage.ts packages/engine/src/signing-needs.ts packages/engine/src/transfers.ts | at:526b430 | base:ARCH@57

## summary
- Show the wage a player would sign for when the owner reviews a counteroffer, for permanent transfers and loans.

## findings
- F1 [o] P2 apps/web/src/shared/routing/bidFacts.ts:47-55 sends only the original demand to EventCenter.tsx:175-195. For demand 1801 and a 200% offer it shows 1801, while packages/engine/src/transfers.ts:284-293,344,803-809 signs at 3602. ← CLUB-14 and CLUB-53 require the offered wage at the retained step. →T1198

## notes
- The owner invoked gusta-yammy for five hours at product scope. The coordinator approves this bounded experiment for candidate 2 only. Base 526b430dabc2b838e732b135044b0c60c509c612, deadline 2026-12-19T14:44:39Z. No release or integration into main without selection.
- Time budget at approval is about 276 minutes. Allow up to 50 minutes for this attempt including review and the batch gate.
- Compare 1801 at 100%, 125%, 150% and 200%. Expected in minor units are 1801, 2251, 2701 and 3602 for both loan and transfer. Preserve incoming terms, missing records and precision above Number.MAX_SAFE_INTEGER. Reject changed signing outcomes or save changes.
- Use deterministic task tests including the approval view, ARCH-30 checks, independent review and batch. Revert by omitting the candidate.
- T1198 result. Six regressions failed before the change. In the 1950 England fixture both permanent and loan approvals showed £7 at 200% and now show £15. The four steps on a demand of 1801 give 1801, 2251, 2701 and 3602. All 29 focused tests, 38 architecture checks and 2080 affected units passed.
- Independent review by codex-yr02 of codex-yw02's submission bee22ef9308f98f467c715c796280592d1fd667f. Approved in review 284f3913-4e51-450f-9c85-91f50e60c99e. Both calculations now use the same unchanged exact minor-unit arithmetic. Incoming contracts, fees, RNG and save facts are preserved.
- ARCH-30 task checks including lint and i18n passed. The integrated candidate passed spec lint, affected tests and pnpm run verify:batch with 4868 tests passed, 3 skipped in the unchanged build.tradeoffs.test.ts suite, 0 failures in 570.142 s.
- Remaining limits. First batch had three failures across staging/incidents.test.ts and progression.runahead.test.ts, including two timeouts. Both files passed in isolation (54 tests), followed by a clean full run on the same SHA with unchanged limits and coverage. The cause of the first failures is uncertain. No browser or E2E run.
- The following verified candidate commit precedes this Markdown-only record: 59c140cd60e7a3e0dacd70a086ef7944bc71563e. No executable input changed after verification.
