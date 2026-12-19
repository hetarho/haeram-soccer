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
