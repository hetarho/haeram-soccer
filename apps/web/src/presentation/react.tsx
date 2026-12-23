import { message as sourceMessage } from '../../../../packages/contracts/src/messages';
import { localizeValue, useTextLocale } from './text';
import { richMessage } from './LocalizedMessage';
import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { PresentationController } from './controller';
import type { ThemeImageNeed } from './theme';

const PresentationContext = createContext<PresentationController | null>(null);
/** Which preference a picker edits; without one it offers both. */
export type PresentationField = 'theme' | 'locale';
const SettingsContext = createContext<{
  open: boolean;
  field?: PresentationField;
  show(field?: PresentationField): void;
  close(): void;
} | null>(null);

export function PresentationProvider({
  controller,
  children,
}: {
  controller: PresentationController;
  children: ReactNode;
}) {
  useTextLocale();
  const [picker, setPicker] = useState<{ field?: PresentationField }>();
  return (
    <PresentationContext value={controller}>
      <SettingsContext
        value={{
          open: !!picker,
          field: picker?.field,
          show: (field) => setPicker({ field }),
          close: () => setPicker(undefined),
        }}
      >
        {localizeValue(children)}
      </SettingsContext>
    </PresentationContext>
  );
}

export function usePresentationController() {
  const controller = useContext(PresentationContext);
  if (!controller) throw new Error('PresentationProvider is missing');
  return controller;
}
export function usePresentation() {
  const controller = usePresentationController();
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
}
export function useLocale() {
  const locale = usePresentation().locale;
  if (!locale) throw new Error('Locale resources are not ready');
  return locale;
}
export function useTheme() {
  const theme = usePresentation().theme;
  if (!theme) throw new Error('Theme resources are not ready');
  return theme;
}
/** Decorative icons also render in isolated markup tests without application resources. */
export function useOptionalTheme() {
  const controller = useContext(PresentationContext);
  const theme = useSyncExternalStore(
    controller?.subscribe ?? (() => () => {}),
    () => controller?.getSnapshot().theme,
    () => controller?.getSnapshot().theme,
  );
  return theme;
}
/** Register semantic needs so a new pack resolves only the facility scenes currently mounted. */
export function useThemeNeed(need?: ThemeImageNeed) {
  const controller = useContext(PresentationContext);
  const identity = JSON.stringify(need);
  useLayoutEffect(
    () => (need ? controller?.registerNeed(need) : undefined),
    [controller, identity],
  );
}
export function usePresentationSettings() {
  const settings = useContext(SettingsContext);
  if (!settings) throw new Error('PresentationProvider is missing');
  return settings;
}

const pendingStyle = { padding: 24, fontFamily: 'sans-serif' };
/** The line a page shows until its first screen can render. */
export function PresentationPending() {
  useTextLocale();
  return (
    <main aria-busy style={pendingStyle}>
      <p role="status" data-testid="presentation-pending">
        {localizeValue(sourceMessage('copy.react.415b7dd8e6'))}
      </p>
    </main>
  );
}

/** After first success, resource changes never unmount the game or its drafts/playback. */
export function PresentationBoundary({ children }: { children: ReactNode }) {
  useTextLocale();
  const snapshot = usePresentation();
  const controller = usePresentationController();
  if (snapshot.locale && snapshot.theme) return children;
  return (
    <main aria-busy={snapshot.pending} style={pendingStyle}>
      <p
        role={snapshot.error ? 'alert' : 'status'}
        data-testid={snapshot.error ? 'presentation-initial-error' : 'presentation-pending'}
      >
        {localizeValue(
          snapshot.error
            ? sourceMessage('copy.react.16f89a11ed')
            : sourceMessage('copy.react.415b7dd8e6'),
        )}
      </p>
      {localizeValue(
        !!snapshot.error && (
          <button data-testid="presentation-retry" onClick={() => void controller.retry()}>
            {richMessage('presentation.retry')}
          </button>
        ),
      )}
    </main>
  );
}
