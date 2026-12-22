import { useId, useState } from 'react';
import type { Fixture, Score, World } from '../../../../../../packages/contracts/src/types';
import { ClubLink } from '../../../entities/club';
import { number } from '../../../presentation/format';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { displayMessage, useTextLocale } from '../../../presentation/text';
import { PixelIcon } from '../../../shared/ui/PixelIcon';
import {
  nextScenario,
  projectRound,
  type Assumptions,
  type Place,
  type Scenario,
} from '../lib/leagueScenario';
import s from './LeagueScenario.module.css';

const MAX_GOALS = 99;
const DRAW = { home: 0, away: 0 };

function position({ rank, points }: Place) {
  return rank === undefined
    ? richMessage('league.scenario.unranked', { points: number(points) })
    : richMessage('copy.LeagueInsights.73769a8d11', { p0: number(rank), p1: number(points) });
}

function zone({ zone }: Place) {
  if (zone === 'automatic') return richMessage('league.scenario.automatic');
  if (zone === 'playoff') return richMessage('league.scenario.playoff');
  if (zone === 'relegation') return richMessage('copy.LeagueInsights.744675b522');
}

function Goals({
  club,
  goals,
  set,
}: {
  club: string;
  goals?: number;
  set: (value: number) => void;
}) {
  useTextLocale();
  return (
    <div className={s.goals}>
      <button
        type="button"
        data-ui="tertiary"
        aria-label={displayMessage('league.scenario.remove', { club })}
        disabled={!goals}
        onClick={() => goals && set(goals - 1)}
      >
        −
      </button>
      <b aria-live="polite">{goals === undefined ? '—' : number(goals)}</b>
      <button
        type="button"
        data-ui="secondary"
        aria-label={displayMessage('league.scenario.add', { club })}
        disabled={goals === MAX_GOALS}
        onClick={() => set((goals ?? 0) + 1)}
      >
        +
      </button>
    </div>
  );
}

function ScenarioBoard({
  w,
  ids,
  scenario,
  expanded,
}: {
  w: World;
  ids: string[];
  scenario: Scenario;
  expanded: boolean;
}) {
  useTextLocale();
  const [scores, setScores] = useState<Assumptions>(() => new Map());
  if (!expanded) return null;
  const { current, projected } = projectRound(ids, w.tables, scenario, scores);
  const update = (id: string, score?: Score) => {
    const next = new Map(scores);
    if (score) next.set(id, score);
    else next.delete(id);
    setScores(next);
  };

  const team = (id: string) => (
    <div className={s.team} data-own={id === w.playerClub || undefined}>
      {id === w.playerClub && (
        <span data-ui="badge" data-compact>
          {richMessage('copy.BallonDorView.8434ac1486')}
        </span>
      )}{' '}
      <ClubLink w={w} id={id} />
      <small>{position(projected[id])}</small>
    </div>
  );
  const ours = w.playerClub;
  const draw = `${number(DRAW.home)}–${number(DRAW.away)}`;
  return (
    <div className={s.board} data-surface="panel">
      <p className={s.hint}>{richMessage('league.scenario.hint', { draw })}</p>
      <div className={s.summary}>
        <div
          role="status"
          aria-atomic="true"
          aria-label={displayMessage('copy.LeagueInsights.611540a8e8')}
        >
          <div>
            {richMessage('copy.LeagueInsights.0f095a67a5')}
            <strong>{position(current[ours])}</strong>
            {zone(current[ours])}
          </div>
          <div>
            {richMessage('league.scenario.projected')}
            <strong>{position(projected[ours])}</strong>
            {zone(projected[ours])}
          </div>
        </div>
        <button
          type="button"
          data-ui="tertiary"
          disabled={!scores.size}
          onClick={() => setScores(new Map())}
        >
          {richMessage('copy.LabPage.645b60b46a')}
        </button>
      </div>
      <ul className={s.matches} aria-label={displayMessage('league.scenario.projected')}>
        {scenario.matches.map(({ id, home, away, score: actual }) => {
          const own = home === ours || away === ours;
          const score = scores.get(id);
          const names = {
            home: w.clubs.find((club) => club.id === home)!.name,
            away: w.clubs.find((club) => club.id === away)!.name,
          };
          const label = score
            ? displayMessage('league.scenario.clear', names)
            : displayMessage('league.scenario.draw', { home: names.home, away: names.away, draw });
          return (
            <li key={id} data-own={own || undefined}>
              <div className={s.pair}>
                {team(home)}
                <span>{richMessage('copy.LeagueInsights.f130559f0e')}</span>
                {team(away)}
              </div>
              {actual ? (
                <strong className={s.actual}>
                  {richMessage('league.scenario.actual', {
                    home: number(actual.home),
                    away: number(actual.away),
                  })}
                </strong>
              ) : (
                <div className={s.pair}>
                  <Goals
                    club={names.home}
                    goals={score?.home}
                    set={(home) => update(id, { home, away: score?.away ?? 0 })}
                  />
                  <button
                    type="button"
                    data-ui="tertiary"
                    className={s.middle}
                    title={label}
                    aria-label={label}
                    onClick={() => update(id, score ? undefined : DRAW)}
                  >
                    {score ? <PixelIcon name="close" size={16} /> : draw}
                  </button>
                  <Goals
                    club={names.away}
                    goals={score?.away}
                    set={(away) => update(id, { home: score?.home ?? 0, away })}
                  />
                </div>
              )}
            </li>
          );
        })}
        {scenario.byes.map((id) => (
          <li key={id}>
            {team(id)}
            {richMessage('copy.AwaySummary.0bd25447f8')}
          </li>
        ))}
      </ul>
      <p className={s.hint}>{richMessage('copy.LeagueInsights.bf8f84928a')}</p>
    </div>
  );
}

/** Opening the tool never changes the results selector. A collapse retains the owner's draft. */
export function LeagueScenario({
  w,
  ids,
  fixtures,
  rounds,
}: {
  w: World;
  ids: string[];
  fixtures: Fixture[];
  rounds: number[];
}) {
  useTextLocale();
  const label = useId();
  const [expanded, setExpanded] = useState<boolean>();
  const scenario = nextScenario(w, ids, fixtures, rounds);
  if (!scenario) return null;
  // Worker refreshes can replace objects without changing any league facts. Only a change in
  // those facts invalidates the draft. Don't build a key or rank the table until first opened.
  const scope =
    expanded !== undefined &&
    JSON.stringify([
      w.id,
      w.year,
      w.playerClub,
      scenario.division,
      ids.map((id) => [id, w.tables[id]]),
      fixtures.map((f) => [f.id, f.round, f.home, f.away, f.score]),
    ]);
  return (
    <section className={s.scenario} aria-labelledby={label}>
      <button
        type="button"
        data-ui="secondary"
        id={label}
        className={s.toggle}
        aria-expanded={!!expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <PixelIcon name="table" size={18} />
        {richMessage('league.scenario.title', { round: number(scenario.number) })}
        <PixelIcon name="chevronDown" size={16} />
      </button>
      {scope && (
        <ScenarioBoard key={scope} w={w} ids={ids} scenario={scenario} expanded={!!expanded} />
      )}
    </section>
  );
}
