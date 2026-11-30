# T1084 — taking in a staging reply (ARCH-34)

Main-thread work per staging reply of a watched match: the staging's copy of the frame list plus the
pitch's seven frame-wide readings (samples on the presentation clock, ball travel, dead-ball beats,
goal instants, figure action windows, gait distances, keepers by sample).

- before: tree `61bcfa15a6c7` (base of T1084), the whole-frame reading the pitch did on every reply
  (`reply-cost.ts whole`, run from a detached worktree of that commit with the same `node_modules`).
- after: the T1084 tree, `createPlaybackTimeline` extended by each reply (`reply-cost.ts incremental`).
- workload: `careerWorld({ country: 'ENG', seed: 'moments' })`, its next own match staged whole
  (`stagedPlayback`, 96 frames, ~50–60 samples and ~550 ball points a minute), replies as the staging
  sends them (the first minute, then `STAGING_BATCH_MINUTES` = 2). Every reply arriving at minutes
  5–15 and 81–91 is timed (`performance.now`, CPU-bound), 20 passes after 3 warm-up passes.
- machine: Intel Xeon Silver 4214 (12 cores), Node 24.22.1 via `pnpm exec tsx`, shared host at load
  average 20–22 throughout; the two sides alternated process by process (before, after) three times.

| run | side | minute 10 median / mean ms | minute 85 median / mean ms | 85 ÷ 10 median / mean |
|---|---|---|---|---|
| 1 | before | 5.90 / 8.10 | 69.89 / 80.99 | 11.84 / 10.00 |
| 1 | after | 1.02 / 1.93 | 1.14 / 3.27 | 1.12 / 1.70 |
| 2 | before | 5.74 / 6.86 | 67.69 / 75.76 | 11.79 / 11.04 |
| 2 | after | 1.14 / 1.69 | 1.10 / 2.23 | 0.97 / 1.32 |
| 3 | before | 5.92 / 6.56 | 67.30 / 76.77 | 11.37 / 11.70 |
| 3 | after | 1.15 / 1.74 | 1.09 / 2.25 | 0.95 / 1.29 |

Before, a reply near minute 85 cost about 11–12 times one near minute 10; after, the medians are
equal within noise (×0.95–1.12) and the means within ×1.3–1.7. A minute-85 reply went from a median
67–70 ms to 1.1 ms (about 60× less) on this host; minute 10 from 5.7–5.9 ms to 1.0–1.15 ms.

After the change a reply costs about 1 ms whatever the minute (`breakdown.ts` at minute 11: gait
distances 0.37, keepers 0.20, samples 0.15, travel 0.09, windows 0.08 ms), except on the replies
where V8 grows the timeline's long arrays (samples, times, ball track and its times, ball travel): a
per-reply read of the presentation timeline alone is 0.04–0.2 ms with spikes of 0.5–1.4 ms at the
replies reaching minutes 29, 41, 63 and 87. They are amortised (each array grows by a factor), which
is why the minute-85 mean sits above its median.

An earlier read timed only the reply 85 → 87 (minute 10: 9 → 11): before 6.1 / 64.5 ms (×10.6),
after 1.0–1.1 / 3.9–4.4 ms (×3.7–3.8). That reply is one of the growth replies above, so the
windowed read replaced it.
