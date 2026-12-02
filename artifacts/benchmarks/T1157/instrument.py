"""Trace fixture allocation on disposable copies while leaving the primary waits run untouched."""

from pathlib import Path
import sys

tree = Path(sys.argv[1])


def edit(path, replacements):
    file = tree / path
    source = file.read_text()
    for before, after, *expected in replacements:
        if source.count(before) != (expected[0] if expected else 1):
            raise ValueError(f"{path}: changed landmark: {before}")
        source = source.replace(before, after)
    file.write_text(source)


edit("packages/engine/src/season.ts", [
    (
        "  if (simulator && !sequential && jobs.length < fixtures.length && helperReadable(w, jobs)) {",
        """  const trace = { day: w.calendar?.day, fixtures: fixtures.map((f) => f.id),
    jobIds: jobs.map(({ fixture }) => fixture.id), commits: [], remote: [], start: performance.now() };
  if (globalThis.__allocationRounds) globalThis.__allocationRounds.push(trace);
  globalThis.__allocationRound = trace;
  if (simulator && !sequential && jobs.length < fixtures.length && helperReadable(w, jobs)) {""",
    ),
    (
        "    for (const f of fixtures) if (ownFixture(w, f)) phase.played.set(f, playFixture(w, f, observe));",
        """    trace.ownAt = performance.now();
    for (const f of fixtures) if (ownFixture(w, f)) phase.played.set(f, playFixture(w, f, observe));
    trace.ownDone = performance.now();""",
    ),
    (
        "      recordMatch(w, p, true);",
        """      recordMatch(w, p, true);
      globalThis.__allocationRound?.commits.push(p.record.id);""",
        2,
    ),
    (
        "    results?.forEach((result, i) => {",
        """    const trace = globalThis.__allocationRound;
    if (trace) {
      trace.joinAt = performance.now();
      trace.resultIds = results?.map((result) => result.record.id);
    }
    results?.forEach((result, i) => {""",
    ),
    (
        "    const playbacks = fixtures.map((f) => phase.played.get(f) ?? playFixture(w, f, observe));",
        """    if (trace) {
      trace.rejoined = phase.played.size;
      trace.joinDone = performance.now();
    }
    const playbacks = fixtures.map((f) => phase.played.get(f) ?? playFixture(w, f, observe));""",
    ),
    (
        """  const phase = pendingRounds.get(w);
  if (!phase)""",
        """  const trace = globalThis.__allocationRound;
  if (trace) trace.settleAt = performance.now();
  const phase = pendingRounds.get(w);
  if (!phase)""",
    ),
    (
        "  clubDay(w);\n  return ownPlayback;",
        """  clubDay(w);
  if (trace) trace.settleDone = performance.now();
  return ownPlayback;""",
    ),
])

edit("apps/web/src/runtime/helperPool.ts", [
    (
        "      encoded = this.writer.encode(copy, id);",
        """      const trace = globalThis.__allocationRound;
      const started = performance.now();
      encoded = this.writer.encode(copy, id);
      if (trace) trace.encodeMs = performance.now() - started;
      const snapshot = encoded.snapshot;
      encoded.snapshot = () => {
        const before = performance.now();
        const result = snapshot();
        if (trace) trace.snapshotMs = (trace.snapshotMs ?? 0) + performance.now() - before;
        return result;
      };""",
    ),
    (
        "        resolve(results);",
        """        if (globalThis.__allocationRound) globalThis.__allocationRound.poolDone = performance.now();
        resolve(results);""",
    ),
    (
        "            void this.simulate(copy, local)",
        """            const trace = globalThis.__allocationRound;
            if (trace) trace.local = { jobs: local.length, at: performance.now() };
            void this.simulate(copy, local)""",
    ),
    (
        "                if (results.length !== local.length) return this.disable();",
        """                if (trace) trace.local.done = performance.now();
                if (results.length !== local.length) return this.disable();""",
    ),
])

edit("apps/web/src/runtime/fixtureHelper.ts", [
    (
        "      const { copy, rosterChanged } = reader.apply(job);",
        """      const trace = globalThis.__allocationWorker;
      if (trace) trace.decodeAt = performance.now();
      const { copy, rosterChanged } = reader.apply(job);
      if (trace) trace.decodeDone = performance.now();""",
    ),
    (
        "      if (rosterChanged) invalidate(copy);",
        """      if (rosterChanged) invalidate(copy);
      if (trace) trace.computeAt = performance.now();
      const results = job.jobs.map((roundJob) => simulate(copy, roundJob));
      if (trace) trace.computeDone = performance.now();""",
    ),
    (
        "        results: job.jobs.map((roundJob) => simulate(copy, roundJob)),",
        "        results,",
    ),
])

edit("scripts/perf/waits.ts", [
    (
        "  for (const key of Object.keys(spent)) delete spent[key];",
        """  for (const key of Object.keys(spent)) delete spent[key];
  globalThis.__allocationRounds = [];
  globalThis.__allocationRound = undefined;""",
    ),
    (
        "    serve(parentPort);",
        """    const port = {
      onmessage: null,
      postMessage(reply) {
        parentPort.postMessage({ reply, trace: { ...globalThis.__allocationWorker, sendAt: performance.now() } });
      },
    };
    serve(port);
    parentPort.on('message', ({ job, sentAt }) => {
      globalThis.__allocationWorker = { sentAt, recvAt: performance.now() };
      port.onmessage({ data: job });
    });""",
    ),
    (
        "  const port: HelperPort = {",
        """  let span;
  const port: HelperPort = {""",
    ),
    (
        "      worker.postMessage(job);",
        """      span = { jobs: job.jobs.length, snapshot: job.copy !== undefined,
        wireLength: (job.patch ?? job.copy).length, postAt: before };
      globalThis.__allocationRound.remote.push(span);
      worker.postMessage({ job, sentAt: before });
      span.postDone = performance.now();""",
    ),
    (
        "  worker.on('message', (data: HelperReply) => port.onmessage?.({ data }));",
        """  worker.on('message', ({ reply, trace }) => {
    Object.assign(span, trace, { deliveredAt: performance.now() });
    port.onmessage?.({ data: reply });
  });""",
    ),
    (
        "  return { kind, ms, postedMs: received - t, cloneMs, replyHash, ...spent, reply };",
        """  const phaseTrace = globalThis.__allocationRounds;
  return { kind, ms, postedMs: received - t, cloneMs, replyHash, ...spent, phaseTrace, reply };""",
    ),
])
