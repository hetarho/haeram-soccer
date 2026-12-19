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
