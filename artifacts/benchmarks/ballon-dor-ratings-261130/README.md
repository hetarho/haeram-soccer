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

## Result

Claude independently approved the recipe at commit `2221f1d8b460c302d38ac7b961f64c460b908b9f` and
tree `32340b5596e78592bbe3b1559030650b12381126`. The reviewed recipe SHA-256 was
`6e38c99a8e1e22f9302fb3a2685cb2a71a9f8df72dd1c0fe1db0a6860b297bab` and the reviewed command documentation
SHA-256 was `c8810883165f1e9c75180126926c97c6dd623063cd7701c169fdcdc68895d987` (review session
`d40a18a8-72e8-43a5-9c7f-be90c4e337f3`).

All 24 seasons completed with control parity. [The recorded output](results.jsonl) has SHA-256
`f58859461058ac1bf2a146463949340970fcbef1c2558fba4dee09245180dabc` and contains all 216 podiums.

| Production share | Rating cap | FW wins | MF wins | DF wins | GK wins | DF podium places |
| ---------------- | ---------- | ------- | ------- | ------- | ------- | ---------------- |
| 0.25             | 240        | 16      | 6       | 2       | 0       | 6                |
| 0.45             | 240        | 16      | 6       | 2       | 0       | 6                |
| 0.60             | 240        | 17      | 5       | 2       | 0       | 6                |
| 0.75             | 240        | 17      | 5       | 2       | 0       | 6                |
| 0.90             | 240        | 18      | 5       | 1       | 0       | 4                |
| **1.00**         | **240**    | **18**  | **5**   | **1**   | **0**   | **3**            |
| 1.00             | 200        | 18      | 5       | 1       | 0       | 3                |
| 1.00             | 160        | 18      | 5       | 1       | 0       | 3                |
| 1.00             | 120        | 18      | 5       | 1       | 0       | 2                |

Select the full production share and a 240-point rating cap. It keeps the observed defensive
winners exceptional while leaving enough rating weight for dominant match form. Gustavo
Clemente, a left back, won the 1988/89 replay for seed `award-positions-1988-5`. The counts describe
these 24 seasons across the three starting eras. The award tests independently exercise the
exceptional defender and goalkeeper paths.
