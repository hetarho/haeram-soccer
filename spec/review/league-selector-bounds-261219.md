# REVIEW league-selector-bounds-261219
> st:converted@261219 | scope:apps/web/src/entities/league/lib/league.ts apps/web/src/entities/league/lib/league.test.ts | at:526b430 | base:ARCH@57

## summary
- Resolve unsupported league selectors through the existing missing-selector fallback so a stale link still opens the season page.

## findings
- F1 [o] P2 apps/web/src/entities/league/lib/league.ts:133-135 accepts KOR.0.0, ENG.4.0 and ITA.2.3 despite absent catalog groups. LeaguePicker.tsx:40,107 uses country(), which throws for the unsupported code in packages/catalogs/src/index.ts:167-170. ← WEB-40 and WEB-65 support catalog leagues and default to our division for an absent selection. →T1205

## notes
- The owner invoked gusta-yammy for five hours at product scope. The coordinator approves this bounded experiment for candidate 9 only. Base 526b430dabc2b838e732b135044b0c60c509c612, deadline 2026-12-19T14:44:39Z. No release or integration into main without selection.
- Time budget at approval is about 81 minutes. Allow up to 50 minutes for this attempt including review and the batch gate.
- Reproduce with competitionRoute on /leagues?league=KOR.0.0&view=teams and parseLeague. Expect undefined for invalid selectors with valid ITA.2.1 unchanged. Check every catalog group before and after. Reject loss of any supported group or changes to leagueParam.
- Run league, competition navigation, affected unit and batch gates. The fix can be omitted independently.
- T1205 result. Eight regressions reproduced on base. Missing countries, tiers and groups now take the existing undefined-selector path. All 23 supported groups across eight countries round-trip, with 29 boundary selectors rejected. 14 isolated league tests, 25 navigation tests, 445 affected unit tests and the complete league suite passed.
- Independent review by codex-yr09 of codex-yw09's submission 9004978db7fc0170a50dd051712efc4adc0353d7. Approved in review 84ae7177-833d-4bd2-ba0c-e79c61e5a50e. 284 live and past route cases kept year and view, and nonexistent choices fell back to that season's own league.
- ARCH-30 task checks including lint and i18n passed. The integrated candidate passed spec lint, affected tests and pnpm run verify:batch with 4869 tests passed, 3 skipped in the unchanged build.tradeoffs.test.ts suite, 0 failures in 647.078 s.
- Remaining limits. Selection validity uses the current catalog. Unsupported old selections take the same fallback as malformed ones. No router rewrite, browser or E2E run.
- The following verified candidate commit precedes this Markdown-only record: de23ff5cbf275230db6840c5f90819ba6bf32aaa. No executable input changed after verification.
