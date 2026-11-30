# Brief size under `brief: cited` (261130)

Command: `vibe brief T### --json` for every todo task at head 33239992c (`measure.mjs`, results in `results.json`).
Sizes: `size.chars` is the brief's own character count; the JSON column is the whole `--json` output in bytes.

| task | brief chars | --json bytes | complete | decisions | named IDs missing |
|---|---|---|---|---|---|
| T1076 | 29,514 | 55,106 | yes | 18 | - |
| T1077 | 455,753 | 718,186 | yes | 322 | - |
| T1078 | 461,492 | 732,612 | yes | 329 | - |
| T1079 | 468,313 | 743,087 | yes | 337 | - |
| T1080 | 451,945 | 710,947 | yes | 314 | - |
| T1081 | 448,799 | 705,651 | yes | 310 | - |
| T1082 | 448,807 | 705,484 | yes | 311 | - |
| T1083 | 454,704 | 712,555 | yes | 315 | - |
| T1084 | 448,104 | 704,245 | yes | 310 | - |
| T1085 | 446,771 | 702,127 | yes | 309 | - |
| T1086 | 456,909 | 720,323 | yes | 322 | - |
| T1087 | 446,957 | 699,725 | yes | 310 | - |
| T1088 | 452,419 | 713,922 | yes | 317 | - |
| T1091 | 444,707 | 696,003 | yes | 308 | - |
| T1092 | 457,533 | 717,157 | yes | 320 | - |
| T1093 | 465,805 | 733,825 | yes | 329 | - |

Findings
- Every brief says `complete:yes`; no decision ID named in a task's header, goal, acceptance or impl notes is missing, so no inbox `suggest` is needed.
- Sizes of 444,707-468,313 chars (15 of 16 tasks) match planning's 446-468 KB under `cited`; against the 515-549 KB of T1056/T1064/T1066 (domain scope) that is 9-19% smaller, against planning's 455-490 KB same-task domain figure only 2-9%.
- T1076 shows `cited` working: its notes cite few hubs and its brief is 29,514 chars (18 decisions).
- Hubs: the other 15 tasks all land at 308-337 decisions because they cite or sit under ARCH-28 (named by `ARCH-32`'s related set and by T1091's own notes) and the always set (ARCH-30, ARCH-32 pull referrers across every domain). Planning measured ARCH-28 alone pulling 310 decisions. Dropping ARCH-28 and ARCH-32 from citations/always is what would shrink briefs; whether `cited` stays is the owner's call.
