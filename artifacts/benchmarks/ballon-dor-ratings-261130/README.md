# Ballon d’Or winner positions under rating-based scoring

T1090 plays the first complete owned season in 24 independently seeded worlds. The 1962, 1988 and
2024 starting eras each contribute eight worlds, all with the first English top-flight club under
the default takeover settings. Each scoring variant uses the same settled match records, the same
honours and the same closing player attributes as the initial award formula. The runner verifies
that its control matches the actual archived podium for every seed.

Run from the clean, independently reviewed recipe commit with dependencies installed.

```sh
pnpm exec tsx artifacts/benchmarks/ballon-dor-ratings-261130/replay.mts 6 > .tmp/award-balance-replays.jsonl
sha256sum .tmp/award-balance-replays.jsonl
```

The JSONL begins with the source and input manifest, records each seed's podiums or failure, and
ends with a receipt and counts by position and era. Preserve the output digest and completion
status with the results. The variant grid holds class points and honours constant. Market
composition, start era and takeover club are specific to this sample.
