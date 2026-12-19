# REVIEW season-map-availability-261219
> st:converted@261219 | scope:apps/web/src/runtime/host.ts apps/web/src/runtime/protocol.ts apps/web/src/shared/lib/liveState.ts apps/web/src/pages/journal/ui/FixtureNotebook.tsx apps/web/src/runtime/host.archive.test.ts apps/web/src/runtime/protocol.test.ts apps/web/src/pages/journal/ui/FixtureNotebook.test.ts | at:526b430 | base:ARCH@57

## summary
- Keep the map shortcut accurate for watched fixtures outside the last 30 records through the end of the current season.

## findings
- F1 [o] P2 apps/web/src/runtime/host.ts:1099 publishes only latestOwnMatches(w, 30). apps/web/src/pages/journal/ui/FixtureNotebook.tsx:51-53,165-177 treats absence from this window as an unwatched match. With 31 settled fixtures and maps for matches 1 and 31, only 31 gets a shortcut. ← WEB-84 and MATCH-5 keep watched material for the season. →T1200

## notes
- The owner invoked gusta-yammy for five hours at product scope. The coordinator approves this bounded experiment for candidate 4 only. Base 526b430dabc2b838e732b135044b0c60c509c612, deadline 2026-12-19T14:44:39Z. No release or integration into main without selection.
- Time budget at approval is about 215 minutes. Allow up to 50 minutes for this attempt including review and the batch gate.
- Use the 31-match fixture with material on the first and last rows. Expect both shortcuts and none for unwatched fixtures. Include year rollover, older prepared views and the existing 30-record limit. Reject extra full records, added database scans or save changes.
- Compare available IDs on that fixture before and after. Require deterministic unit coverage, affected suites, independent review and ARCH-30 batch. Roll back by omitting this candidate.
- T1200 result. The 31-fixture test offered maps for [31] before and [1,31] after. With no maps among the newest 30 it changed from [] to [1]. All 21 focused and 398 affected tests passed, as did the archive integration test. Only material IDs are added for the current season. The full-match window stays at 30.
- Independent review by codex-yr04 of codex-yw04's submission 28dd286c23e7d026d1d4bae96b183ccc81dd609f. Approved in review 330e0052-c117-409c-b151-050955e89f11. Confirmed older views, year changes, retained filters and ordering, bounded projection and on-demand reads.
- ARCH-30 task checks including lint and i18n passed. The integrated candidate passed spec lint, affected tests and pnpm run verify:batch with 4865 tests passed, 3 skipped in the unchanged build.tradeoffs.test.ts suite, 0 failures in 925.45 s.
- Remaining limits. The initial affected tests and a focused retry hit the existing progression timing failures. The unchanged task gate then passed. Older prepared views fall back to the records they contain until refreshed. No browser or E2E run.
- The following verified candidate commit precedes this Markdown-only record: 351e6cdb34e29257b0e782029462d015b7691ac2. No executable input changed after verification.
