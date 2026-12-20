# REVIEW shot-map-captions-261219
> st:converted@261219 | scope:apps/web/src/entities/match/lib/materialView.ts apps/web/src/entities/match/lib/materialView.test.ts apps/web/src/entities/match/ui/MaterialPitch.tsx apps/web/src/features/match-viewer/ui/MatchMaterial.tsx apps/web/src/features/match-viewer/ui/MatchMaterial.test.ts packages/contracts/src/source-messages.ts apps/web/public/presentation/locales | at:526b430 | base:ARCH@57

## summary
- Translate the selected shot and its tooltip from recorded facts in the active locale, keeping names verbatim and formatting expected goals consistently.

## findings
- F1 [o] P2 apps/web/src/entities/match/lib/materialView.ts:93-112 combines a player, cell, xG value and outcome into one source string. MatchMaterial.tsx:65-73,107-124 and MaterialPitch.tsx:79-87,156 localize that string after composition. The savedRecord fixture shows “페널티 스폿 Division 근” in en-GB and “페널티 스폿 . Liga근” alongside 0.45 in German. ← WEB-84/90 and ARCH-32 require localized shot detail and intact names. →T1203

## notes
- The owner invoked gusta-yammy for five hours at product scope. The coordinator approves this bounded experiment for candidate 7 only. Base 526b430dabc2b838e732b135044b0c60c509c612, deadline 2026-12-19T14:44:39Z. No release or integration into main without selection.
- Time budget at approval is about 132 minutes. Allow up to 50 minutes for this attempt including review and the batch gate.
- Compare the materialView savedRecord fixture in ko-KR, en-GB and de-DE. Require a translated cell and outcome, exact name, correct decimals and current selection on language change. Test shots for each team and preserve geometry.
- Reject a change to engine labels, shot facts, layout, generic localization or playback. Unit checks, ARCH-30 gates, real-pack regression tests and independent review. Roll back by dropping this proposal.
- T1203 result. Two regression cases failed on base. The German caption used to translate the player name and leak Korean inside the zone. The selected shot now updates on language changes and shows the original name and localized two-place expected goals. 9 focused tests and 3217 affected units passed.
- Independent review by codex-yr07 of codex-yw07's submission ff0030e103d399d51da75c6d28c9c8e9674db0dd. Approved in review b39a4135-dd67-4e0c-b387-0e1335d261f6. The reviewer checked 1920 cases across all 12 packs, 40 cells and four outcomes plus 24 switches with a selection, confirming names, shapes and accessibility.
- ARCH-30 task checks including lint and i18n passed. The integrated candidate passed spec lint, affected tests and pnpm run verify:batch with 4865 tests passed, 3 skipped in the unchanged build.tradeoffs.test.ts suite, 0 failures in 1008.125 s.
- Remaining limits. The existing English Saves and German Tore labels use plurals even for a single outcome (P3). Two new caption templates are present in all packs. No browser or E2E run.
- The following verified candidate commit precedes this Markdown-only record: 57397aa4e4ce5956a585fcde843797bec2039ef7. No executable input changed after verification.
