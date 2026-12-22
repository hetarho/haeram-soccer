import { message as sourceMessage } from '../../../../../../packages/contracts/src/messages';
import { displayMessage, localizeValue, useTextLocale } from '../../../presentation/text';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { decimal, number } from '../../../presentation/format';
import { useId, useMemo, useState } from 'react';
import type { MatchRecord, World } from '../../../../../../packages/contracts/src/types';
import { BAND_EDGES, LANE_EDGES, PITCH } from '../../../../../../packages/engine/src/match/pitch';
import { FIELD, MaterialPitch } from '../../../entities/match';
import {
  missingMaterialMessageId,
  ownSide,
  px,
  py,
  shotDots,
  shotTotals,
  sideReport,
} from '../../../entities/match';
import { chanceQuestions } from '../lib/chanceQuiz';
import { ChanceQuiz } from './ChanceQuiz';
import { TabList } from '../../../shared/ui/PageTabs';
import { Segments } from '../../../shared/ui/Segments';
import s from '../../../shared/ui/styles/MatchMaterial.module.css';
import app from '../../../shared/ui/styles/App.module.css';

type Tab = 'shots' | 'report' | 'quiz';
const TABS = [
  ['shots', sourceMessage('copy.MatchMaterial.4783334a0f')],
  ['report', sourceMessage('copy.MatchMaterial.4932b1af38')],
] as const;
const QUIZ_TABS = [...TABS, ['quiz', sourceMessage('shotQuiz.tab')]] as const;

/**
 * An own match's post-match material (→WEB-84, MATCH-25, SHOT-1): shot map,
 * tactical report and optional quiz on the theatre's 1.9:1 pitch. Loaded lazily, outside the entry (→ARCH-28).
 */
export function MatchMaterial({ record, w }: { record: MatchRecord; w: World }) {
  useTextLocale();
  if (!record.material) {
    return (
      <section className={s.material} aria-label={displayMessage('copy.stories.a3b55318c6')}>
        <p data-surface="inset" className={s.missing} role="status">
          {richMessage(missingMaterialMessageId(record.year, w.year))}
        </p>
      </section>
    );
  }
  return (
    <MaterialTabs
      key={JSON.stringify([w.id, record.year, record.id, record.material.shots])}
      record={record}
      w={w}
    />
  );
}

function MaterialTabs({ record, w }: { record: MatchRecord; w: World }) {
  useTextLocale();
  const [tab, setTab] = useState<Tab>('shots');
  const [round, setRound] = useState(0);
  const questions = useMemo(() => chanceQuestions(record, round), [record, round]);
  const id = `material-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <section className={s.material} aria-label={displayMessage('copy.stories.a3b55318c6')}>
      <TabList
        tabs={questions.length ? QUIZ_TABS : TABS}
        value={tab}
        onChange={setTab}
        label={displayMessage('copy.MatchMaterial.1d3ede7cc3')}
        idPrefix={id}
        className={app.seasonTabs}
      />
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${tab}`}>
        {localizeValue(tab === 'shots' && <ShotMap record={record} w={w} />)}
        {localizeValue(tab === 'report' && <Report record={record} w={w} />)}
        {questions.length > 0 && (
          <ChanceQuiz
            round={round}
            active={tab === 'quiz'}
            questions={questions}
            replay={() => setRound(round + 1)}
          />
        )}
      </div>
    </section>
  );
}

function ShotMap({ record, w }: { record: MatchRecord; w: World }) {
  const locale = useTextLocale();
  const dots = useMemo(() => shotDots(record, w, locale?.t, localizeValue), [record, w, locale]);
  const own = ownSide(record, w);
  const mine = shotTotals(record, own),
    theirs = shotTotals(record, own === 0 ? 1 : 0);
  const totals = (t: typeof mine) =>
    displayMessage('copy.MatchMaterial.6b3044f0d7', {
      p0: number(t.shots),
      p1: number(t.goals),
      p2: decimal(t.xg, 2),
    });
  return (
    <MaterialPitch
      key={record.id}
      marks={dots}
      label={displayMessage('copy.MatchMaterial.7dec06e088', {
        p0: totals(mine),
        p1: totals(theirs),
      })}
      legend={
        <ul className={s.legend}>
          <li>
            {richMessage('copy.MatchMaterial.9da7983267', {
              p0: <i className={`${s.key} ${s.ownKey}`} />,
              p1: totals(mine),
            })}
          </li>
          <li>
            {richMessage('copy.MatchMaterial.870b086e6f', {
              p0: <i className={`${s.key} ${s.otherKey}`} />,
              p1: totals(theirs),
            })}
          </li>
          <li>{richMessage('copy.MatchMaterial.cf5a470964')}</li>
        </ul>
      }
    >
      {localizeValue(
        dots.map((dot, i) => {
          const className = `${s.shot} ${dot.own ? s.ownShot : s.otherShot} ${dot.goal ? s.goal : ''}`;
          return dot.header ? (
            <path
              key={i}
              className={className}
              data-testid="shot-dot"
              data-mark={i}
              data-label={dot.label}
              d={`M ${dot.cx} ${dot.cy - dot.r * 1.2} L ${dot.cx + dot.r * 1.2} ${dot.cy} L ${dot.cx} ${
                dot.cy + dot.r * 1.2
              } L ${dot.cx - dot.r * 1.2} ${dot.cy} Z`}
            >
              <title>{dot.label}</title>
            </path>
          ) : (
            <circle
              key={i}
              className={className}
              data-testid="shot-dot"
              data-mark={i}
              data-label={dot.label}
              cx={dot.cx}
              cy={dot.cy}
              r={dot.r}
            >
              <title>{dot.label}</title>
            </circle>
          );
        }),
      )}
    </MaterialPitch>
  );
}

function Report({ record, w }: { record: MatchRecord; w: World }) {
  const locale = useTextLocale();
  const count = locale?.formatters.number ?? String;
  const own = ownSide(record, w);
  const [side, setSide] = useState<'own' | 'opponent'>('own');
  const view = sideReport(
    record,
    side === 'own' ? own : own === 0 ? 1 : 0,
    locale && locale.id !== locale.defaultPack.id ? { message: displayMessage, count } : undefined,
  );
  if (!view) return <p className={s.caption}>{richMessage('copy.MatchMaterial.f7e6dbe02f')}</p>;
  const marks = view.lanes.map((lane) => ({
    label: displayMessage('copy.MatchMaterial.0758648940', {
      p0: lane.label,
      p1: count(lane.entries),
      p2: count(lane.box),
    }),
  }));
  const most = Math.max(1, ...view.lanes.map((l) => l.entries));
  const length = px(PITCH.length) - px(BAND_EDGES[5]);
  return (
    <>
      <Segments
        label={displayMessage('copy.MatchMaterial.ff24187b5b')}
        options={[
          ['own', sourceMessage('copy.BallonDorView.8434ac1486')],
          ['opponent', sourceMessage('copy.MatchBriefing.1a46398092')],
        ]}
        value={side}
        onChange={setSide}
      />
      <ul className={s.sentences}>
        {view.sentences.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <MaterialPitch
        key={record.id}
        marks={marks}
        label={displayMessage('copy.MatchMaterial.bd972e8fc6', {
          p0: view.lanes.map((l) => `${localizeValue(l.label)} ${count(l.entries)}`).join(', '),
        })}
        legend={<p className={s.caption}>{richMessage('copy.MatchMaterial.636103a009')}</p>}
      >
        <line
          className={s.thirdLine}
          x1={px(BAND_EDGES[5])}
          x2={px(BAND_EDGES[5])}
          y1={FIELD.y}
          y2={FIELD.y + FIELD.height}
        />
        {localizeValue(
          view.lanes.map((lane, i) => {
            const y0 = py(LANE_EDGES[i]!),
              y1 = py(LANE_EDGES[i + 1]!);
            const { label } = marks[i];
            return (
              <g key={lane.label} data-mark={i} data-label={label}>
                <title>{label}</title>
                <rect
                  className={s.bar}
                  x={px(BAND_EDGES[5])}
                  y={y0 + (y1 - y0) * 0.2}
                  width={Math.max(0.6, (length * lane.entries) / most)}
                  height={(y1 - y0) * 0.6}
                />
                <text className={s.barText} x={px(BAND_EDGES[5]) - 2} y={(y0 + y1) / 2} dy="0.36em">
                  {count(lane.entries)}({count(lane.box)})
                </text>
              </g>
            );
          }),
        )}
      </MaterialPitch>
      <table className={s.thirds}>
        <caption>{richMessage('copy.MatchMaterial.5e76ad2114')}</caption>
        <thead>
          <tr>
            <th scope="col" />
            {localizeValue(
              view.regains.map((t) => (
                <th key={t.label} scope="col">
                  {localizeValue(t.label)}
                </th>
              )),
            )}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{richMessage('copy.MatchMaterial.56c5361e6e')}</th>
            {localizeValue(view.regains.map((t) => <td key={t.label}>{count(t.count)}</td>))}
          </tr>
          <tr>
            <th scope="row">{richMessage('copy.MatchMaterial.447e3db7c9')}</th>
            {localizeValue(view.losses.map((t) => <td key={t.label}>{count(t.count)}</td>))}
          </tr>
        </tbody>
      </table>
    </>
  );
}
