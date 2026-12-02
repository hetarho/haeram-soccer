"""Retain paired helper wait inputs and the parity digests from completed waits-pair runs."""

from hashlib import sha256
import json
from pathlib import Path
from statistics import median
import sys

directory = Path(sys.argv[1])


def read(name):
    data = (directory / f"{name}.json").read_bytes()
    return json.loads(data), sha256(data).hexdigest()


def replies(report):
    return [[r["kind"], r["step"], r["replyHash"]] for r in report["rows"]]


summary, _ = read("summary")
serial, serial_sha = read("serial")
assert summary["parity"] and summary["serialParity"]
assert summary["rounds"] == 8
reply_sequence = replies(serial)
report = {key: summary[key] for key in (
    "seed", "decade", "steps", "rounds", "helpers", "parity", "serialParity", "loads"
)}
report.update({
    "serialReportSha256": serial_sha,
    "liveAndReopenedFacts": serial["hash"],
    "canonicalMemory": serial["memoryHash"],
    "terminalReplyCount": len(reply_sequence),
    "replySequenceSha256": sha256(json.dumps(reply_sequence, separators=(",", ":")).encode()).hexdigest(),
    "helperCalls": {key: summary["calls"][key] for key in ("helper-cold", "helper-warm")},
    "sampleColumns": ["destinationYear.day", "snapshot", "baselineReplyMs", "candidateReplyMs",
                      "baselineFirstPostMs", "candidateFirstPostMs"],
    "pairs": [],
})

for index in range(report["rounds"]):
    base, base_sha = read(f"base-{index}")
    candidate, candidate_sha = read(f"candidate-{index}")
    samples = []
    for side in (base, candidate):
        assert side["hash"] == side["reopenedHash"] == serial["hash"]
        assert side["memoryHash"] == serial["memoryHash"]
        assert replies(side) == reply_sequence
    for a, b in zip(base["rows"], candidate["rows"], strict=True):
        assert a.get("helperPosts") == b.get("helperPosts")
        if not a.get("helperPosts"):
            continue
        assert a["from"] == b["from"] and a["to"] == b["to"]
        assert a["helperSnapshotPosts"] == b["helperSnapshotPosts"]
        samples.append([a["to"], bool(a["helperSnapshotPosts"]), a["postedMs"], b["postedMs"],
                        a["firstHelperPost"], b["firstHelperPost"]])
    report["pairs"].append({
        "first": "candidate" if index % 2 else "baseline",
        "rawSha256": [base_sha, candidate_sha],
        "samples": samples,
    })
for state, snapshot in (("cold", True), ("warm", False)):
    group = [s for pair in report["pairs"] for s in pair["samples"] if s[1] == snapshot]
    report["helperCalls"][f"helper-{state}"]["firstPostMediansMs"] = [median(s[i] for s in group) for i in (4, 5)]

print(json.dumps(report, indent=2))
