"""Label actual helper dispatches in a disposable copy of scripts/perf/helper-pair.mjs."""

from pathlib import Path
from sys import argv

file = Path(argv[1])
source = file.read_text()

for before, after in [
    ("    const clocks = () => {", "    let posted, firstClock;\n    const clocks = () => {"),
    (
        "postMessage: (job) => worker.postMessage(job)",
        """postMessage(job) {
                  const start = performance.now();
                  const phases = globalThis.__t1155;
                  if (!posted.length) phases.firstHelperPost = start - firstClock;
                  posted.push(job.copy === undefined ? 'delta' : 'snapshot');
                  worker.postMessage(job);
                  phases.helperTransport = (phases.helperTransport ?? 0) + performance.now() - start;
                }""",
    ),
    (
        "      const s = sides[i],\n        start = clocks(),\n        label =",
        "      posted = [];\n      globalThis.__t1155 = {};\n"
        "      const s = sides[i],\n        start = clocks();\n      firstClock = start.wall;\n"
        "      const label =",
    ),
    ("        label,\n", "        label,\n        posted,\n        phases: globalThis.__t1155,\n"),
]:
    if source.count(before) != 1:
        raise ValueError("source-landmark-count", before, source.count(before))
    source = source.replace(before, after)

file.write_text(source)
