# REVIEW localized-fixture-stage-261219
> st:converted@261219 | scope:apps/web/src/presentation/competitionLabels.ts apps/web/src/presentation/format.ts apps/web/src/presentation/format.test.ts apps/web/src/features/match-prep/ui/FixtureKitSelector.tsx apps/web/src/features/match-prep/ui/FixtureKitSelector.test.ts packages/contracts/src/source-messages.ts apps/web/public/presentation/locales | at:526b430 | base:ARCH@57

## summary
- Render the competition, stage and leg in the active locale for the next match, fixture lists and preparation.

## findings
- F1 [o] P2 apps/web/src/presentation/competitionLabels.ts:35-55 concatenates source labels that consumers such as ClubHub.tsx:101 pass through generic lookup. Real en-GB shows “Last England Cups 8” and “Champions League 8강 2차 match” for an English cup quarter-final and a European second leg. ← WEB-90 and ARCH-32 require translated display labels while keeping source facts intact. →T1202

## notes
- The owner invoked gusta-yammy for five hours at product scope. The coordinator approves this bounded experiment for candidate 6 only. Base 526b430dabc2b838e732b135044b0c60c509c612, deadline 2026-12-19T14:44:39Z. No release or integration into main without selection.
- Time budget at approval is about 154 minutes. Allow up to 50 minutes for this attempt including review and the batch gate.
- Use actual en-GB, de-DE and ko-KR packs on a domestic quarter-final, two European legs, a single-leg final, league or group phases and missing metadata. Expect the translated competition, stage and correct leg together, retaining Korean wording and all original fixture identities.
- Compare the failing and corrected output in task tests. Reject a global heuristic, changed saved labels, user-name translation or missing translations. Run task, independent review and ARCH-30 batch. Independent rollback by dropping this candidate.
- T1202 result. Three cases failed on base, including an English quarter-final shown as “Last England Cups 8” and a second leg containing Korean. Fixture labels now resolve the competition, stage and leg independently. 17 targeted tests and 682 affected unit tests passed.
- Independent review by codex-yr06 of codex-yw06's submission a8a1930e417be21541be9097a83bc4232d0d28a8. Approved in review c606c9f2-e2c1-47d0-b9e8-752d1e3907e6. The independent reviewer checked 336 label cases and 24 kit preparation cases across the 12 registered packs. Source labels, home and away names, date and venue were preserved.
- ARCH-30 task checks including lint and i18n passed. The integrated candidate passed spec lint, affected tests and pnpm run verify:batch with 4863 tests passed, 3 skipped in the unchanged build.tradeoffs.test.ts suite, 0 failures in 679.372 s.
- Remaining limits. The checks cover the tested stages, real packs and rendering paths. No browser or E2E run. Fallback for unknown fixture metadata remains in place.
- The following verified candidate commit precedes this Markdown-only record: 4af24b70b5f8529d92a316e8d2471b7d4b9a3d10. No executable input changed after verification.
