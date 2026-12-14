import { displayMessage, useTextLocale } from '../../../presentation/text';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { useLocale } from '../../../presentation/react';
import type { ReactNode } from 'react';
import { settingsOf } from '../../../../../../packages/engine/src/responsibilities';
import { useGameState } from '../../../runtime/store';
import { useProgression, type ProgressionController } from '../../../runtime/progression';
import type { GuideDestinations } from '../lib/navigation';
import { Dialog } from '../../../shared/ui/Dialog';
import { PixelIcon } from '../../../shared/ui/PixelIcon';
import s from './PlayGuide.module.css';

/**
 * 클럽 키우기 가이드 (→WEB-16): the owner's loop in five steps, each with one action that closes the
 * guide and opens the surface it names. No action sends a game command or moves the calendar; a
 * step marks completion only from its actual milestone, read live from the shown view. While a
 * match is being watched the guide only reads: leaving the match would end the watch and resume
 * the clock it stopped (→WEB-16/18), so every action waits until the watch ends.
 */
export function PlayGuide({
  controller,
  destinations,
  onClose,
}: {
  /** The clock whose live watch holds the actions. */
  controller: ProgressionController;
  /** Where the steps lead: the game's surfaces (`guideNavigation`), or a preview's samples. */
  destinations: GuideDestinations;
  onClose: () => void;
}) {
  const locale = useTextLocale();
  /** Step numbers in the reader's digits, two places wide (01–05). */
  const stepNumber = (value: number) =>
    locale?.formatters.decimal(value, {
      useGrouping: false,
      minimumIntegerDigits: 2,
      maximumFractionDigits: 0,
    }) ?? String(value).padStart(2, '0');
  const watching = useProgression(controller, (state) => state.watching);
  const { t } = useLocale();
  const automatic = useGameState(
    (state) => !state.view || settingsOf(state.view.world).mode === 'automatic',
  );
  // A milestone landing while the guide is open marks its step at once.
  const goals = useGameState((state) => state.view?.milestones?.goals);
  const mark = (id: string) =>
    !!goals?.some((goal) => goal.id === id && goal.done) && (
      <span>{richMessage('copy.PlayGuide.11b5ab8eb3')}</span>
    );
  const delegation = displayMessage('copy.ApprovalButtons.df74662f55'),
    board = displayMessage('office.strategy.title'),
    news = displayMessage('shell.news'),
    team = displayMessage('navigation.team'),
    academy = displayMessage('team.view.academy');
  const steps: { title: ReactNode; body: ReactNode; action: string; open: () => void }[] = [
    {
      title: richMessage('guide.step.decide.title'),
      body: automatic
        ? richMessage('guide.step.decide.automatic', { delegation })
        : richMessage('guide.step.decide.manual', {
            inbox: displayMessage('copy.ApprovalButtons.216a759610'),
            delegation,
          }),
      action: delegation,
      open: destinations.delegation,
    },
    {
      title: richMessage('guide.step.direction.title'),
      body: richMessage('guide.step.direction', { board }),
      action: board,
      open: destinations.strategy,
    },
    {
      title: richMessage('guide.step.advance.title', { mark: mark('debut') }),
      body: richMessage('guide.step.advance', {
        nextEvent: displayMessage('copy.ProgressControls.dde292aa5d', { p0: '' }),
        nextMatch: displayMessage('copy.ClubHub.c0ee2913e3'),
      }),
      // Home holds NEXT MATCH and the controls; the guide itself never moves the calendar.
      action: t('navigation.dashboard'),
      open: destinations.home,
    },
    {
      title: richMessage('guide.step.read.title'),
      body: richMessage('guide.step.read', { news, board }),
      action: news,
      open: destinations.news,
    },
    {
      // Growth reads in 팀's 유소년 list, whose growth column shows it (→WEB-112).
      title: richMessage('guide.step.growth.title', { mark: mark('player-growth') }),
      body: richMessage('guide.step.growth', {
        team,
        academy,
        growth: displayMessage('team.column.growth'),
      }),
      action: displayMessage('guide.step.growth.action', { team, view: academy }),
      open: destinations.academy,
    },
  ];
  return (
    <Dialog
      label={displayMessage('shell.guide')}
      onClose={onClose}
      actions={
        <button data-ui="primary" className={s.close} onClick={onClose}>
          {richMessage('copy.PlayGuide.22d7fe45cb')}
        </button>
      }
    >
      <ol className={s.steps}>
        {steps.map((step, index) => (
          <li key={index} data-guide-step={index + 1}>
            <b>{stepNumber(index + 1)}</b>
            <div>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
              <button
                type="button"
                data-ui="secondary"
                className={s.go}
                disabled={watching}
                onClick={() => {
                  if (controller.store.getState().watching) return;
                  onClose();
                  step.open();
                }}
              >
                {step.action}
                <PixelIcon name="chevronRight" size={16} />
              </button>
            </div>
          </li>
        ))}
      </ol>
      <p data-surface="inset" className={s.note}>
        {richMessage('copy.PlayGuide.680d5e9edd')}
      </p>
    </Dialog>
  );
}
