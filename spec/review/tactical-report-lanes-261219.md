# REVIEW tactical-report-lanes-261219
> st:converted@261219 | scope:apps/web/src/entities/match/lib/materialView.ts apps/web/src/entities/match/lib/materialView.test.ts apps/web/src/features/match-viewer/ui/MatchMaterial.tsx apps/web/src/features/match-viewer/ui/MatchMaterial.test.ts packages/contracts/src/source-messages.ts apps/web/public/presentation/locales apps/web/src/entities/match/ui/MaterialPitch.tsx | at:526b430 | base:ARCH@57

## summary
- Show translated entry lanes and duel summaries in tactical analysis and the accessible pitch description.

## findings
- F1 [o] P2 apps/web/src/entities/match/lib/materialView.ts:63-67,149-172,209-218 attaches Korean particles to lane names and joins duel strings before rendering. MatchMaterial.tsx:152-159 also joins untranslated lanes for the SVG. A right half-space with 12 entries yields “right entered 하프스페이스로 12 times” in en-GB. ← WEB-84/90 and ARCH-32 apply to visible and accessible text. →T1204

## notes
- The owner invoked gusta-yammy for five hours at product scope. The coordinator approves this bounded experiment for candidate 8 only. Base 526b430dabc2b838e732b135044b0c60c509c612, deadline 2026-12-19T14:44:39Z. No release or integration into main without selection.
- Time budget at approval is about 102 minutes. Allow up to 50 minutes for this attempt including review and the batch gate.
- Set the second side of the saved report fixture to 12 entries at lane 3 and 4 at lane 2, with 5 box entries at lane 3. Compare sentences and the five-lane accessible label in Korean, English and German. Reject lost counts, changed rankings or untranslated tokens.
- Run real-pack deterministic tests, existing affected cases, ARCH-30 batch and independent review. Omit the proposal to revert.
