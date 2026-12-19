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
- T1204 result. Two regressions reproduced on base. The mixed-language entry and box lines now use the active lane names. Selected lane captions, tooltips and accessible summaries follow team and locale changes. All 8 focused and 332 affected unit tests passed.
- Independent review by codex-yr08 of codex-yw08's submission 2f4cf9865e1299beb57f292005f5d91c4cf9c323. Approved in review 12490444-3863-4206-95d7-df97bad1f28e. 120 real-pack combinations covered both teams and all five lanes. Counts, geometry, the source API and Korean particles remain correct.
- ARCH-30 task checks including lint and i18n passed. The integrated candidate passed spec lint, affected tests and pnpm run verify:batch with 4864 tests passed, 3 skipped in the unchanged build.tradeoffs.test.ts suite, 0 failures in 636.561 s.
- Remaining limits. Spanish, Japanese and Indonesian keep a winner-style heading for a list of duel ratios (P3). This works independently of T1203. Check shared pitch, view, test and resource edits together if both are selected. No browser or E2E run.
- The following verified candidate commit precedes this Markdown-only record: fbba2a0166f8bbf863bfbdebfa4904cf91cac39a. No executable input changed after verification.
