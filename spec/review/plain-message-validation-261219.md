# REVIEW plain-message-validation-261219
> st:converted@261219 | scope:apps/web/src/presentation/contracts.ts apps/web/src/presentation/registry.test.ts | at:526b430 | base:ARCH@57

## summary
- Reduce validation cost for plain locale messages while preserving every parameter check and error.

## findings
- F1 [o] P2 apps/web/src/presentation/contracts.ts:268-277,281,342 parses every template with a Set, substitution and sorting, even for the 62,964 plain messages among 85,212 registered entries. ← ARCH-32/34 require unchanged validation and evidence beyond noise. →T1206

## notes
- The owner invoked gusta-yammy for five hours at product scope. The coordinator approves this bounded experiment for candidate 10 only. Base 526b430dabc2b838e732b135044b0c60c509c612, deadline 2026-12-19T14:44:39Z. No release or integration into main without selection.
- Time budget at approval is about 62 minutes. Allow up to 50 minutes for this attempt including review and the batch gate.
- Before and after, use all registered packs (SHA-256 of raw index.json then each resource in registry order 8fd98a04db8b7bc445610930662c69136bcacba60b0fb00dd1e1c6331d47be91). Preparse JSON then validate the baseline and all 12 packs against it. Hash every validated result outside the timer. Include empty, plain, parameterized, plural, orphan brace, invalid name, repeated parameter and mismatched pack checks.
- Use identical bundling for base and candidate. Pin the temporary measurement script before editing production. Eight serial processes alternate load order and AB/BA pairs, one warm-up pair and five measured pairs each. Primary is main-thread CPU. Report paired wall time too. Use scripts/perf/stats.ts verdict on per-process median log ratios. Accept only upper 95% bound below 1 with matching outputs and errors. Stop on mismatch or inconclusive result.
- Retain environment, workload and harness hashes, raw values, timestamps, commands, SHAs and outputs. ARCH-30 task and batch plus independent review. No claims for overall startup or full task latency.
- As scripts/perf/ab.mjs has no locale workload, reproduce its paired execution contract with a short external driver. Keep both trees on the same Node and dependency versions and use scripts/perf/stats.ts for the unchanged decision rule. Include the initial control observations before considering the change.
- T1206 result. The fast path returns an empty list only when neither brace occurs. Every output matched across 8 alternating-load processes with five measured pairs after one warm-up pair. The CPU ratio was 0.8663 (95% interval 0.8604–0.8701) with medians 130.62 and 112.52 ms. Elapsed ratio 0.8665 (0.8607–0.8710) with medians 132.14 and 113.95 ms. See T1206 for the workload, method and sample details.
- Independent review by codex-yr10 of codex-yw10's submission e66ee066cae8c1beb8e67c9c2aad997a10050180. Approved in review 25827a68-427c-4198-a0ea-0aa79d61d442. The reviewer recomputed all paired results, checked the measured tree against the submission and confirmed output, error type and message parity. All 425 affected tests passed.
- ARCH-30 task checks including lint and i18n passed. The integrated candidate passed spec lint, affected tests and pnpm run verify:batch with 4860 tests passed, 3 skipped in the unchanged build.tradeoffs.test.ts suite, 0 failures in 664.322 s.
- Remaining limits. Only in-memory checks of already parsed language packs were measured. This does not measure game startup, entire application speed or memory. Timings are specific to this host. No browser or E2E run.
- The following verified candidate commit precedes this Markdown-only record: 52b3a4c97d2bafc59c1ccd8a95d57323b99c03f9. No executable input changed after verification.
- The task archive summarizes the gate. For individual process ratios, MADs, hashes and commands, run `git show e66ee066cae8c1beb8e67c9c2aad997a10050180:spec/tasks/T1206.plain-message-validation.md`. Measurements used an Apple M1 Max with Node 26.8.1, Zod 4.6.5 and esbuild 0.28.2. Median absolute deviations on CPU were 1.71 and 1.35 ms. Both sets of validated outputs had the same digest, ba3a300a0a2fd8cecccf99ae793804a39fdc015b3b139a80ed4a0307de716906.
