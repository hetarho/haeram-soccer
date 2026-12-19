# REVIEW translation-source-traversal-261219
> st:converted@261219 | scope:scripts/validate-i18n.ts scripts/validate-i18n.test.ts | at:526b430 | base:ARCH@57

## summary
- Check the same translation calls and diagnostics without building parent pointers for the entire TypeScript syntax tree.

## findings
- F1 [o] P2 scripts/validate-i18n.ts:52-57 asks TypeScript to set parents for each parsed tree. The scanner at lines 61,75,99-112 passes the source file explicitly and visits only descendants. ← ARCH-32/34 require identical diagnostic coverage and a measured improvement. →T1207

## notes
- The owner invoked gusta-yammy for five hours at product scope. The coordinator approves this bounded experiment for candidate 11 only. Base 526b430dabc2b838e732b135044b0c60c509c612, deadline 2026-12-19T14:44:39Z. No release or integration into main without selection.
- Time budget at approval is about 42 minutes. Allow up to 39 minutes for this attempt including review and the batch gate.
- The suspected cost is the unused parent-pointer construction in ts.createSourceFile. Compare full validateI18n(root) on the same checkout and inputs. Freeze a harness before editing and record the file names, byte count and aggregate input hash, dependency versions and bundle fingerprints. Include the same real locales, messages, references, success values, paths, ordered errors and locations on a deliberately invalid temporary fixture.
- Use the same bundling and runtime for both versions. Serial paired runs in eight processes, one warm-up pair then five alternating AB/BA pairs per process and alternating load order. Await every run. Primary is thread CPU, also record wall time. Use scripts/perf/stats.ts verdict on per-process median log ratios. Accept only when the CPU ratio's 95% upper bound is below 1 and all outputs and diagnostics match. Reject any changed coverage.
- Record raw samples, hashes and environment for review. No time claim for the overall test suite. Require normal task, independent review and batch. Stop on any behavior difference or insufficient evidence.
- T1207 result. Across 8 processes with one warm-up and five measured pairs each on Apple M1 Max and Node 26.8.1, main thread CPU medians were 652.79 and 581.70 ms (MAD 12.35 and 15.03 ms), paired ratio 0.8856 (95% interval 0.8641–0.8956). Elapsed medians were 693.37 and 620.79 ms, ratio 0.8922 (0.8657–0.9010). See `git show f5f9abd2e36d47b2aa86980c4b6bec2ab6a50fd3:spec/tasks/T1207.translation-source-traversal.md` for the detailed results.
- Independent review by codex-yr11 of codex-yw11's submission f5f9abd2e36d47b2aa86980c4b6bec2ab6a50fd3. Approved in review 3bbab516-75b7-440b-91c4-c9a0cc3b22b2. The independent reviewer checked the hashes and order of all 788 reads for 787 files, replicated the 13 ordered errors and locations and recomputed the paired results. All runs returned 12 locales, 7101 messages and 8219 references. Seven existing i18n rules tests and the new regression passed.
- ARCH-30 task checks including lint and i18n passed. The integrated candidate passed spec lint, affected tests and pnpm run verify:batch with 4861 tests passed, 3 skipped in the unchanged build.tradeoffs.test.ts suite, 0 failures in 629.616 s.
- Remaining limits. Only validateI18n(root) on this host was measured. CLI startup and full suite performance are outside the comparison. Do not add the two validation candidates’ reductions. No browser or E2E run.
- The following verified candidate commit precedes this Markdown-only record: 6f37638f705dc799ff65cb47348baa1838fbcebc. No executable input changed after verification.
