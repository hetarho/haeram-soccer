import { displayMessage, localizeValue, useTextLocale } from '../../presentation/text';
import { richMessage } from '../../presentation/LocalizedMessage';
import { useId, type ReactNode } from 'react';
import { settingsOf } from '../../../../../packages/engine/src/responsibilities';
import { modeSwitchBlocked } from '../../entities/office';
import { gameStore, useGameState } from '../../runtime/store';
import {
  AWAY_LIMITS,
  useProgression,
  type AwayLimit,
  type BackgroundSettings,
  type ProgressionController,
} from '../../runtime/progression';
import { useLocale, usePresentation, usePresentationSettings } from '../../presentation/react';
import { Dialog } from '../../shared/ui/Dialog';
import { PixelIcon, type PixelIconName } from '../../shared/ui/PixelIcon';
import { Select } from '../../shared/ui/Select';
import s from './AppMenu.module.css';

function MenuRow({
  icon,
  title,
  detail,
  onClick,
}: {
  icon: PixelIconName;
  title: string;
  detail?: string;
  onClick: () => void;
}) {
  useTextLocale();
  return (
    <button className={s.row} data-ui="navigation" data-menu-row onClick={onClick}>
      <span className={s.icon}>
        <PixelIcon name={icon} size={20} />
      </span>
      <span className={s.copy}>
        <b>{localizeValue(title)}</b>
        {localizeValue(detail && <small>{localizeValue(detail)}</small>)}
      </span>
      <PixelIcon name="chevronRight" size={16} />
    </button>
  );
}

function AutomaticPlaySettings({ controller }: { controller: ProgressionController }) {
  useTextLocale();
  const worldId = useGameState(({ view }) =>
    view && settingsOf(view.world).mode === 'automatic' ? view.world.id : undefined,
  );
  const blocked = useGameState(modeSwitchBlocked);
  const background = useProgression(controller, (state) => state.background);
  if (!worldId) return null;

  const update = (preferences: Partial<BackgroundSettings>) => {
    const state = gameStore.getSnapshot();
    const world = state.view?.world;
    if (
      world?.id === worldId &&
      settingsOf(world).mode === 'automatic' &&
      !modeSwitchBlocked(state)
    )
      controller.setBackground(preferences);
  };
  return (
    <>
      <label className={s.preference}>
        {richMessage('copy.OwnerOfficeView.2576957358', {
          p0: (
            <input
              type="checkbox"
              checked={background.resultNotice}
              disabled={blocked}
              onChange={(event) => update({ resultNotice: event.target.checked })}
            />
          ),
        })}
      </label>
      <div role="group" aria-label={displayMessage('copy.OwnerOfficeView.80f971650a')}>
        <label className={s.preference}>
          {richMessage('copy.OwnerOfficeView.7578f9d7cc', {
            p0: (
              <input
                type="checkbox"
                checked={background.hidden}
                disabled={blocked}
                onChange={(event) => update({ hidden: event.target.checked })}
              />
            ),
          })}
        </label>
        <div className={s.preference}>
          <span>{richMessage('copy.OwnerOfficeView.996d14a015')}</span>
          <Select
            aria-label={displayMessage('copy.OwnerOfficeView.8d7d7184d2')}
            disabled={blocked}
            value={background.away}
            onValueChange={(away) => update({ away: away as AwayLimit })}
          >
            {Object.entries(AWAY_LIMITS).map(([value, label]) => (
              <option key={value} value={value}>
                {localizeValue(label)}
              </option>
            ))}
          </Select>
        </div>
        <p className={s.backgroundHint}>{richMessage('settings.background.suspension')}</p>
      </div>
    </>
  );
}

export function AppMenu({
  onClose,
  onNews,
  onGuide,
  onGlossary,
  controller,
  saveTools,
}: {
  onClose: () => void;
  onNews: () => void;
  onGuide: () => void;
  onGlossary: () => void;
  controller?: ProgressionController;
  saveTools: ReactNode;
}) {
  useTextLocale();
  const { t } = useLocale();
  const snapshot = usePresentation();
  const settings = usePresentationSettings();
  const id = useId();
  const label = (entries: readonly { id: string; label: string }[], current: string) =>
    entries.find((entry) => entry.id === current)?.label;
  const open = (action: () => void) => () => {
    onClose();
    action();
  };
  return (
    <Dialog label={localizeValue(t('shell.menu'))} onClose={onClose}>
      <div className={s.menu} data-testid="app-menu">
        {/* Each preference closes the menu and opens a small centered picker, so the change shows. */}
        <section aria-labelledby={`${id}-appearance`}>
          <h3 id={`${id}-appearance`}>{localizeValue(t('shell.appearance'))}</h3>
          <MenuRow
            icon="eye"
            title={localizeValue(t('presentation.changeTheme'))}
            detail={label(snapshot.themeRegistry!.entries, snapshot.theme!.id)}
            onClick={open(() => settings.show('theme'))}
          />
          <MenuRow
            icon="news"
            title={localizeValue(t('presentation.changeLanguage'))}
            detail={label(snapshot.localeRegistry!.entries, snapshot.locale!.id)}
            onClick={open(() => settings.show('locale'))}
          />
        </section>
        <section aria-labelledby={`${id}-game`}>
          <h3 id={`${id}-game`}>{richMessage('shell.gameSettings')}</h3>
          <MenuRow icon="bell" title={localizeValue(t('shell.news'))} onClick={open(onNews)} />
          {controller && <AutomaticPlaySettings controller={controller} />}
        </section>
        <section aria-labelledby={`${id}-help`}>
          <h3 id={`${id}-help`}>{localizeValue(t('shell.help'))}</h3>
          <MenuRow icon="news" title={localizeValue(t('shell.guide'))} onClick={open(onGuide)} />
          <MenuRow
            icon="table"
            title={localizeValue(t('shell.glossary'))}
            onClick={open(onGlossary)}
          />
        </section>
        <section className={s.saveTools} aria-labelledby={`${id}-saves`}>
          <h3 id={`${id}-saves`}>{localizeValue(t('shell.savedGames'))}</h3>
          {localizeValue(saveTools)}
        </section>
      </div>
    </Dialog>
  );
}
