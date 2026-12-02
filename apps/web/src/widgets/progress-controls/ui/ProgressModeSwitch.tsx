import { message as sourceMessage } from '../../../../../../packages/contracts/src/messages';
import { displayMessage, localizeValue, useTextLocale } from '../../../presentation/text';
import { richMessage } from '../../../presentation/LocalizedMessage';
import { useRef, useState } from 'react';
import { settingsOf } from '../../../../../../packages/engine/src/responsibilities';
import { progressionPreferences } from '../../../adapters/progressionPreferences';
import type { GameClient } from '../../../runtime/client';
import type { ProgressionController } from '../../../runtime/progression';
import { useGameState } from '../../../runtime/store';
import { useSteadyQueue } from '../../../shared/lib/useSteadyFlag';
import { Dialog } from '../../../shared/ui/Dialog';
import {
  modeSwitchBlocked,
  modeSwitchPreview,
  type ModeSwitchPreview,
  RESPONSIBILITY_LABELS,
  switchProgressMode,
} from '../../../entities/office';
import { PendingHandover } from '../../../features/approvals';
import s from '../../../shared/ui/styles/ProgressControls.module.css';

/**
 * What a switch does (→WEB-96/120): the target mode and its controls, the reports it keeps or turns
 * on, and the owner's work it delegates (entering automatic) or gives back to him (entering manual)
 * with the waiting work that moves with it.
 */
export function ModeSwitchExplanation({
  manual,
  preview,
}: {
  manual: boolean;
  preview?: ModeSwitchPreview;
}) {
  useTextLocale();
  const areas = preview?.responsibilities.length
    ? preview.responsibilities.map((key) => localizeValue(RESPONSIBILITY_LABELS[key])).join(' · ')
    : undefined;
  return (
    <>
      <strong>{localizeValue(manual ? 'AUTO → MANUAL' : 'MANUAL → AUTO')}</strong>
      <p>
        {localizeValue(
          manual
            ? sourceMessage('copy.ProgressModeSwitch.e7cdb1cba6')
            : sourceMessage('copy.ProgressModeSwitch.d3b71f95ae'),
        )}
      </p>
      <p>
        {localizeValue(
          manual
            ? sourceMessage('copy.ProgressModeSwitch.45b47fe011')
            : sourceMessage('copy.ProgressModeSwitch.a64978b95f'),
        )}
      </p>
      {areas && (
        <p data-testid="mode-switch-responsibilities">
          {displayMessage(manual ? 'progressMode.restored' : 'progressMode.delegated', { areas })}
        </p>
      )}
      {preview && <PendingHandover proposal={preview} />}
      <p className={s.modeHint}>{richMessage('copy.ProgressModeSwitch.b6a9cbcc96')}</p>
    </>
  );
}

export function ProgressModeSwitch({
  client,
  controller,
}: {
  client: GameClient;
  controller: ProgressionController;
}) {
  useTextLocale();
  const state = useGameState((state) => state);
  const shown = useSteadyQueue(state);
  const w = state.view!.world;
  const mode = settingsOf(w).mode;
  const [request, setRequest] = useState<{
    id: string;
    mode: typeof mode;
    preview?: ModeSwitchPreview;
  }>();
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [applying, setApplying] = useState(false);
  const inFlight = useRef(false);
  const close = () => {
    if (!inFlight.current) {
      setRequest(undefined);
      setError('');
      setRemember(false);
    }
  };
  const apply = async (expected: NonNullable<typeof request>, savePreference: boolean) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setApplying(true);
    setError('');
    try {
      await switchProgressMode(client, controller, expected);
      if (savePreference) progressionPreferences.remember();
      setRequest(undefined);
      setRemember(false);
    } catch (cause) {
      setRequest(expected);
      setError(
        cause instanceof Error
          ? cause.message
          : sourceMessage('copy.ProgressModeSwitch.22521b20bc'),
      );
    } finally {
      inFlight.current = false;
      setApplying(false);
    }
  };
  const manual = request?.mode === 'automatic';
  const choose = () => {
    if (applying || modeSwitchBlocked(state)) return;
    const expected = { id: w.id, mode };
    setRemember(false);
    setError('');
    if (progressionPreferences.skipExplanation()) void apply(expected, false);
    else
      setRequest({
        ...expected,
        preview: modeSwitchPreview(w, mode === 'manual' ? 'automatic' : 'manual'),
      });
  };
  return (
    <>
      <button
        className={s.modeSwitch}
        data-ui="primary"
        data-progress-mode
        aria-label={displayMessage('copy.ProgressModeSwitch.2154238879')}
        aria-haspopup={progressionPreferences.skipExplanation() ? undefined : 'dialog'}
        disabled={applying || modeSwitchBlocked(shown)}
        title={localizeValue(
          state.clockRunning ? sourceMessage('copy.ProgressModeSwitch.7150e07f7e') : undefined,
        )}
        onClick={choose}
      >
        <span>{richMessage('copy.ProgressModeSwitch.125c615cb6')}</span>
        <span className={s.modeStatus} data-testid="progression-mode" aria-live="polite">
          {localizeValue(mode === 'manual' ? 'MANUAL' : 'AUTO')}
        </span>
      </button>
      {localizeValue(
        request && (
          <Dialog
            label={displayMessage('copy.ProgressModeSwitch.913a0ecd8c')}
            onClose={close}
            actions={
              <div className={s.modeActions}>
                <button disabled={applying} onClick={close}>
                  {richMessage('common.cancel')}
                </button>
                <button
                  data-ui="primary"
                  disabled={
                    applying ||
                    modeSwitchBlocked(state) ||
                    w.id !== request.id ||
                    mode !== request.mode
                  }
                  onClick={() => void apply(request, remember)}
                >
                  {localizeValue(
                    manual
                      ? sourceMessage('copy.ProgressModeSwitch.60d11a1d2d')
                      : sourceMessage('copy.ProgressModeSwitch.db8e714e4d'),
                  )}
                </button>
              </div>
            }
          >
            <div className={s.modeExplanation} aria-busy={applying}>
              <ModeSwitchExplanation manual={manual} preview={request.preview} />
              <label className={s.remember}>
                {richMessage('copy.ProgressModeSwitch.17b0b8c9bc', {
                  p0: (
                    <input
                      type="checkbox"
                      checked={remember}
                      disabled={applying}
                      onChange={(event) => setRemember(event.target.checked)}
                    />
                  ),
                })}
              </label>
              {localizeValue(error && <p role="alert">{localizeValue(error)}</p>)}
            </div>
          </Dialog>
        ),
      )}
    </>
  );
}
