"""Measure the serial tail on a disposable source tree using the T1157 transport clocks."""

from pathlib import Path
import runpy
import sys

edit = runpy.run_path(str(Path(__file__).resolve().parents[1] / "T1157" / "instrument.py"))["edit"]


def clocks(path, replacements):
    for before, after in replacements:
        edit(path, [(before, after)])


def span(first, after, label, indent="  "):
    return [
        (first, f"{indent}const {label}Started = performance.now();\n" + first),
        (after, f"{indent}if (trace) trace.{label}Ms = performance.now() - {label}Started;\n" + after),
    ]


season = "packages/engine/src/season.ts"
clocks(season, [
    (
        "  if (m.model !== undefined) assertFullMatchRecord(m);",
        """  const trace = globalThis.__allocationRound;
  if (trace?.day === w.calendar?.day) {
    (trace.recordOrder ??= []).push(m.id);
    const started = performance.now();
    if (m.model !== undefined) assertFullMatchRecord(m);
    const key = league ? 'leagueValidationMs' : 'tieValidationMs';
    trace[key] = (trace[key] ?? 0) + performance.now() - started;
  } else if (m.model !== undefined) assertFullMatchRecord(m);""",
    ),
    (
        "  const { fixtures, observe } = phase;",
        """  const trace = globalThis.__allocationRound;
  if (trace) trace.round = w.round;
  const { fixtures, observe } = phase;""",
    ),
    ("    const trace = globalThis.__allocationRound;\n    if (trace) {\n      trace.joinAt", "    if (trace) {\n      trace.joinAt"),
    *span(
        "    const playbacks = fixtures.map((f) => phase.played.get(f) ?? playFixture(w, f, observe));",
        "    fixtures.forEach((f, i) => {",
        "fallback",
        indent="    ",
    ),
    (
        "    fixtures.forEach((f, i) => {",
        "    const recordStarted = performance.now();\n    fixtures.forEach((f, i) => {",
    ),
    (
        "  }\n  // Before the takeover only the clubs nobody owns settle",
        """    if (trace) trace.recordMs = performance.now() - recordStarted;
  }
  const roundStarted = performance.now();
  // Before the takeover only the clubs nobody owns settle""",
    ),
    (
        "  advanceEurope(w, capture, undefined, observe);\n  advanceCups(w, capture, undefined, observe);",
        """  const europeStarted = performance.now();
  const beforeEurope = trace?.recordOrder?.length ?? 0;
  advanceEurope(w, capture, undefined, observe);
  const cupStarted = performance.now();
  const beforeCup = trace?.recordOrder?.length ?? 0;
  advanceCups(w, capture, undefined, observe);
  if (trace) {
    trace.europeMs = cupStarted - europeStarted;
    trace.cupMs = performance.now() - cupStarted;
    trace.europeFixtures = beforeCup - beforeEurope;
    trace.cupFixtures = (trace.recordOrder?.length ?? 0) - beforeCup;
  }""",
    ),
    (
        "  if (w.round % MARKET_REFRESH_ROUNDS === 0) {\n    settleNpcGrowth(w);",
        """  if (w.round % MARKET_REFRESH_ROUNDS === 0) {
    const marketStarted = performance.now();
    settleNpcGrowth(w);
    const marketAfterGrowth = performance.now();""",
    ),
    (
        "    refreshFreeAgents(w);\n    refreshCoachingMarket(w);",
        """    refreshFreeAgents(w);
    const marketBeforeCoaching = performance.now();
    refreshCoachingMarket(w);""",
    ),
    (
        "    if (owned) drawShortlist(w);\n  }\n  w.revision++;",
        """    const marketBeforeShortlist = performance.now();
    if (owned) drawShortlist(w);
    if (trace) {
      trace.marketMs = performance.now() - marketStarted;
      trace.growthMs = marketAfterGrowth - marketStarted;
      trace.marketPoolsMs = marketBeforeCoaching - marketAfterGrowth;
      trace.coachingMarketMs = marketBeforeShortlist - marketBeforeCoaching;
      trace.shortlistMs = performance.now() - marketBeforeShortlist;
    }
  }
  if (trace) trace.roundMs = performance.now() - roundStarted;
  w.revision++;""",
    ),
    (
        "    advanceEurope(w, capture, day, observe);\n    advanceCups(w, capture, day, observe);",
        """    const trace = { day, round: w.round, recordOrder: [], fixtures: [], offLeague: true };
    globalThis.__allocationRounds?.push(trace);
    globalThis.__allocationRound = trace;
    const europeStarted = performance.now();
    const deferFrom = Number(process.env.T1158_DEFER_TIES_FROM_DAY);
    const defer = day >= deferFrom && day < deferFrom + 3;
    if (!defer) advanceEurope(w, capture, day, observe);
    const cupStarted = performance.now();
    trace.europeMs = cupStarted - europeStarted;
    trace.europeFixtures = trace.recordOrder.length;
    if (!defer) advanceCups(w, capture, day, observe);
    trace.cupMs = performance.now() - cupStarted;
    trace.cupFixtures = trace.recordOrder.length - trace.europeFixtures;""",
    ),
    (
        "export function clubDay(w: World, settleNpc = true) {",
        """export function clubDay(w: World, settleNpc = true) {
  const activeTrace = globalThis.__allocationRound;
  const trace = activeTrace?.day === w.calendar?.day ? activeTrace : undefined;
  const clubStarted = performance.now();""",
    ),
    *span("  dailyMarket(w, settleNpc);", "  delegatedBusiness(w);", "dailyMarket"),
    *span("  delegatedBusiness(w);", "  dailyStaff(w);", "delegatedBusiness"),
    *span("  dailyStaff(w);", "  judgePromises(w);", "dailyStaff"),
    (
        "  refreshReadModels(w);\n}\n/** A day's business",
        """  refreshReadModels(w);
  if (trace) trace.clubDayMs = performance.now() - clubStarted;
}
/** A day's business""",
    ),
])
