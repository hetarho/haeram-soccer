import { useId, useLayoutEffect, useRef, useState } from 'react';
import { MaterialPitch } from '../../../entities/match';
import { decimal, number } from '../../../presentation/format';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { displayMessage, useTextLocale } from '../../../presentation/text';
import { CHANCE_RADIUS, type ChancePair } from '../lib/chanceQuiz';
import s from './ChanceQuiz.module.css';

const betterChance = ([first, second]: ChancePair) => (first.xg > second.xg ? 0 : 1);

/** The game stays mounted across tabs. Only the current question ever reaches the pitch. */
export function ChanceQuiz({
  active,
  round,
  questions,
  replay,
}: {
  active: boolean;
  round: number;
  questions: readonly ChancePair[];
  replay: () => void;
}) {
  useTextLocale();
  const questionId = useId();
  const first = useRef<HTMLButtonElement>(null);
  const [index, setIndex] = useState(0);
  const [picks, setPicks] = useState<number[]>([]);
  // Announce the new first choice once its clue is current. Switching tabs keeps tab focus.
  useLayoutEffect(() => {
    if (round || index) first.current?.focus();
  }, [round, index]);
  if (!active) return null;
  const pair = questions[index]!;
  const winner = betterChance(pair);
  const choice = picks[index];
  const answered = choice !== undefined;
  const last = index + 1 === questions.length;
  const correct = picks.filter((pick, i) => pick === betterChance(questions[i]!)).length;
  const marks = pair.map((shot, i) => {
    const method = displayMessage(shot.header ? 'copy.commentary.999150ec9b' : 'shotQuiz.foot');
    const label = displayMessage('shotQuiz.clue', {
      shot: number(i + 1),
      method,
      lane: shot.lane,
      distance: decimal(shot.distance, 1),
    });
    return { label };
  });
  const pick = (i: number) => {
    setPicks((current) => (current.length === index ? [...current, i] : current));
  };
  return (
    <div className={s.quiz}>
      <div className={s.progress}>
        <span>
          {richMessage('shotQuiz.progress', {
            current: number(index + 1),
            total: number(questions.length),
          })}
        </span>
        {picks.length > 0 && (
          <strong>
            {richMessage('shotQuiz.score', {
              correct: number(correct),
              answered: number(picks.length),
            })}
          </strong>
        )}
      </div>
      <h4 id={questionId}>{richMessage('shotQuiz.question')}</h4>
      <MaterialPitch
        key={`${round}-${index}`}
        label={displayMessage('shotQuiz.pitch')}
        marks={marks}
      >
        {pair.map(({ cx, cy }, i) => (
          <g key={i} data-mark={i} data-label={marks[i]!.label} className={s.marker}>
            <title>{marks[i]!.label}</title>
            <circle cx={cx} cy={cy} r={CHANCE_RADIUS} />
            <text x={cx} y={cy}>
              {number(i + 1)}
            </text>
          </g>
        ))}
      </MaterialPitch>
      <div className={s.options} role="group" aria-labelledby={questionId} data-ui="choices">
        {pair.map((shot, i) => (
          <button
            key={i}
            ref={i === 0 ? first : undefined}
            type="button"
            aria-pressed={choice === i}
            aria-disabled={answered}
            onClick={() => pick(i)}
          >
            <span>{marks[i]!.label}</span>
            {answered && (
              <strong>
                {richMessage('shotQuiz.reveal', {
                  xg: decimal(shot.xg, 2),
                  outcome: displayMessage(shot.outcome),
                })}
              </strong>
            )}
          </button>
        ))}
      </div>
      <div role="status" className={s.verdict}>
        {answered && (
          <>
            <strong>
              {richMessage(choice === winner ? 'shotQuiz.hit' : 'shotQuiz.miss', {
                shot: number(winner + 1),
              })}
            </strong>
            <span>{richMessage('shotQuiz.explain')}</span>
          </>
        )}
      </div>
      {answered && (
        <button
          className={s.next}
          type="button"
          data-ui="primary"
          onClick={() => {
            if (last) {
              setPicks([]);
              setIndex(0);
              replay();
            } else setIndex(index + 1);
          }}
        >
          {richMessage(last ? 'shotQuiz.replay' : 'copy.ClubDesignView.aef613c661')}
        </button>
      )}
    </div>
  );
}
