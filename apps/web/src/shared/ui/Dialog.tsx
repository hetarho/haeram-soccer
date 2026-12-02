import { displayMessage, localizeValue, useTextLocale } from '../../presentation/text';
import { PixelIcon } from './PixelIcon';
import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import s from './styles/App.module.css';
import { detachedCopy, exit, play, reducedMotion } from './motion';

const sheet = () => {
  try {
    return matchMedia('(max-width: 760px)').matches;
  } catch {
    return false;
  }
};

// Safari blurs clicked buttons before React opens their dialog. Keep the pointer opener too.
let pointerTrigger: WeakRef<HTMLElement> | undefined;
const rememberPointerTrigger = (event: PointerEvent) => {
  const target =
    event.target instanceof Element
      ? event.target.closest<HTMLElement>('button,a[href],input,select,[tabindex]')
      : null;
  if (target) pointerTrigger = new WeakRef(target);
};
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', rememberPointerTrigger, true);
  import.meta.hot?.dispose(() =>
    document.removeEventListener('pointerdown', rememberPointerTrigger, true),
  );
}

// One background lock survives modal handoffs and nested sheets.
const layers: HTMLElement[] = [];
/**
 * How many dialogs a dialog opens inside. React attaches a nested dialog's layer and runs its
 * effects before its parent's, so the stack orders layers by depth, never by mount order: a sheet
 * opened inside a review stays above it and keeps the focus. A dialog mounted outside the open
 * ones — a global team or player sheet from its host at the shell (→WEB-58, WEB-59), or a page's
 * dialog a sheet hands over to — takes the depth above every open layer, so it never opens behind.
 */
const DialogDepth = createContext(0);
/** Context to retain in secondary sheets opened inside a decision form. */
export const DialogContextNote = createContext<ReactNode>(undefined);
const depths = new WeakMap<HTMLElement, number>();
/** The depth just above every open layer, wherever the asking dialog is mounted. */
function aboveOpenLayers() {
  let depth = 0;
  for (const layer of layers)
    if (layer.isConnected) depth = Math.max(depth, (depths.get(layer) ?? 0) + 1);
  return depth;
}
const inertBefore = new Map<HTMLElement, boolean>();
let unlockBody: (() => void) | undefined;
function syncBackground() {
  const top = layers.findLast((layer) => layer.isConnected);
  for (const node of Array.from(document.body.children)) {
    if (!(node instanceof HTMLElement)) continue;
    if (!inertBefore.has(node)) inertBefore.set(node, node.inert);
    node.inert = node !== top || inertBefore.get(node)!;
  }
}
/**
 * The open layers above the one holding `node`, lowest first: what covers a dialog's content.
 * Empty when nothing covers it or no open layer holds it.
 */
export function layersAbove(node: Element): HTMLElement[] {
  const open = layers.filter((layer) => layer.isConnected);
  const at = open.findIndex((layer) => layer.contains(node));
  return at < 0 ? [] : open.slice(at + 1);
}
/** Makes everything outside `layer` inert and locks body scroll until the returned release. */
export function lockLayer(layer: HTMLElement, depth = 0) {
  if (!layers.length) {
    const scroll = { x: scrollX, y: scrollY };
    const style = document.body.style;
    const old = {
      overflow: style.overflow,
      position: style.position,
      top: style.top,
      left: style.left,
      width: style.width,
      html: document.documentElement.style.overflow,
    };
    style.overflow = 'hidden';
    style.position = 'fixed';
    style.top = `${-scroll.y}px`;
    style.left = `${-scroll.x}px`;
    style.width = '100%';
    document.documentElement.style.overflow = 'hidden';
    unlockBody = () => {
      Object.assign(style, {
        overflow: old.overflow,
        position: old.position,
        top: old.top,
        left: old.left,
        width: old.width,
      });
      document.documentElement.style.overflow = old.html;
      window.scrollTo(scroll.x, scroll.y);
    };
  }
  depths.set(layer, depth);
  const above = layers.findIndex((other) => (depths.get(other) ?? 0) > depth);
  if (above < 0) layers.push(layer);
  else layers.splice(above, 0, layer);
  syncBackground();
  return () => {
    const index = layers.indexOf(layer);
    if (index >= 0) layers.splice(index, 1);
    if (layers.length) syncBackground();
    else {
      for (const [node, inert] of inertBefore) node.inert = inert;
      inertBefore.clear();
      unlockBody?.();
      unlockBody = undefined;
    }
  };
}

export function Dialog({
  label,
  children,
  onClose,
  focusAfterDismiss,
  wide = false,
  fixed = false,
  picker = false,
  summary,
  actions: footerActions,
  layer,
}: {
  label: string;
  children: ReactNode;
  onClose: () => void;
  /** For a multi-dialog workflow, restore its launcher only after an explicit dismissal. */
  focusAfterDismiss?: () => HTMLElement | undefined;
  wide?: boolean;
  /**
   * One height whatever it shows, its body scrolling inside: for content that changes in place
   * (tabs, a read arriving), so the dialog never jumps.
   */
  fixed?: boolean;
  /** A small centered panel over a light dim that keeps the page behind it visible. */
  picker?: boolean;
  /** Persistent context below the title, above the scrolling body. */
  summary?: ReactNode;
  actions?: ReactNode;
  /**
   * What the layer holds, as `data-layer` on its backdrop, for code that asks what covers a sheet
   * (`layersAbove`): the global team and player sheets name themselves.
   */
  layer?: 'team-sheet' | 'player-sheet';
}) {
  useTextLocale();
  const nested = useContext(DialogDepth);
  // Above its parent and every open layer, fixed at mount: it stays where it opened while others
  // open above it and close.
  const [depth] = useState(() => Math.max(nested, aboveOpenLayers()));
  const contextNote = useContext(DialogContextNote);
  const element = useRef<HTMLElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const dismissed = useRef(false);
  const requestClose = () => {
    dismissed.current = true;
    close.current();
  };
  const labelId = useId();
  const content = Children.toArray(children);
  const actionsIndex = content.findLastIndex(
    (child) =>
      isValidElement<{ className?: string }>(child) &&
      child.props.className?.split(' ').includes(s.actions),
  );
  const inferredActions = actionsIndex >= 0 ? content.splice(actionsIndex, 1)[0] : undefined;
  const actions = footerActions === undefined ? inferredActions : footerActions;
  // Prepare entry before paint and clone exits before removal, so no empty frame precedes a ghost.
  useLayoutEffect(() => {
    window.dispatchEvent(new CustomEvent('haeram:dialog', { detail: { id: labelId, open: true } }));
    const active = document.activeElement;
    const previous =
      active instanceof HTMLElement && active !== document.body ? active : pointerTrigger?.deref();
    const layer = backdrop.current!;
    const unlock = lockLayer(layer, depth);
    // Every dialog but a picker rises as a bottom sheet on phones.
    const mobile = !picker && sheet();
    play(layer, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    play(
      element.current,
      [
        { opacity: 0, transform: mobile ? 'translateY(56px)' : 'translateY(12px) scale(0.97)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: mobile ? 300 : 240 },
    );
    const focusable = () =>
      Array.from(
        element.current?.querySelectorAll<HTMLElement>(
          'button,input,select,textarea,a[href],summary,[tabindex]:not([tabindex="-1"])',
        ) || [],
      ).filter((target) => !target.matches(':disabled') && target.getClientRects().length);
    const focusFirst = () => (focusable()[0] || element.current)?.focus({ preventScroll: true });
    focusFirst();
    const key = (e: KeyboardEvent) => {
      if (layers.at(-1) !== layer) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        requestClose();
      }
      // The trap moves focus itself: browsers that skip buttons on Tab (Safari's default) would
      // otherwise leave the dialog when no other field follows.
      if (e.key === 'Tab' && !e.defaultPrevented) {
        const targets = focusable();
        e.preventDefault();
        if (!targets.length) {
          element.current?.focus();
          return;
        }
        const index = targets.indexOf(document.activeElement as HTMLElement);
        const next = e.shiftKey
          ? index <= 0
            ? targets.length - 1
            : index - 1
          : index < 0 || index === targets.length - 1
            ? 0
            : index + 1;
        targets[next].focus();
      }
    };
    const focus = (event: FocusEvent) => {
      if (layers.at(-1) !== layer) return;
      if (!element.current?.contains(event.target as Node)) focusFirst();
    };
    document.addEventListener('keydown', key);
    document.addEventListener('focusin', focus);
    return () => {
      window.dispatchEvent(
        new CustomEvent('haeram:dialog', { detail: { id: labelId, open: false } }),
      );
      document.removeEventListener('keydown', key);
      document.removeEventListener('focusin', focus);
      unlock();
      // Every close path unmounts; a detached copy fades out so no dialog vanishes abruptly.
      if (!reducedMotion()) {
        const ghost = detachedCopy(layer);
        ghost.setAttribute('aria-hidden', 'true');
        ghost.inert = true;
        ghost.style.pointerEvents = 'none';
        document.body.appendChild(ghost);
        const panel = ghost.querySelector('[role="dialog"]');
        panel?.removeAttribute('role');
        void Promise.all([
          exit(ghost, [{ opacity: 1 }, { opacity: 0 }], 180),
          exit(
            panel,
            [{ transform: 'none' }, { transform: mobile ? 'translateY(40px)' : 'scale(0.96)' }],
            180,
          ),
        ]).then(() => ghost.remove());
      }
      requestAnimationFrame(() => {
        if (focusAfterDismiss && !dismissed.current) return;
        const target = focusAfterDismiss ? focusAfterDismiss() : previous;
        if (
          target?.isConnected &&
          !target.closest('[inert]') &&
          (!document.querySelector('[role="dialog"][aria-modal="true"]') ||
            target.closest('[role="dialog"][aria-modal="true"]'))
        )
          target.focus({ preventScroll: true });
      });
    };
  }, []);
  return createPortal(
    <div
      ref={backdrop}
      data-layer={layer}
      className={`${s.modalBackdrop} ${picker ? s.picker : ''}`}
      style={depth ? ({ '--dialog-depth': depth } as CSSProperties) : undefined}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <DialogDepth.Provider value={depth + 1}>
        <section
          ref={element}
          className={`${s.modal} ${fixed ? s.fixed : ''}`}
          style={wide ? { maxWidth: 900 } : undefined}
          role="dialog"
          data-ui="dialog"
          aria-modal="true"
          aria-labelledby={labelId}
          tabIndex={-1}
        >
          <header className={s.modalHead} data-ui="dialog-header">
            <span className={s.sheetHandle} aria-hidden="true" />
            <h2 id={labelId}>{localizeValue(label)}</h2>
            <button
              data-ui="icon"
              className={s.modalClose}
              aria-label={displayMessage('copy.Dialog.f7041ae411')}
              onClick={requestClose}
            >
              <PixelIcon name="close" size={20} />
            </button>
          </header>
          {localizeValue(summary && <div className={s.modalSummary}>{localizeValue(summary)}</div>)}
          <div className={s.modalBody} data-ui="dialog-body">
            {contextNote}
            {localizeValue(content)}
          </div>
          {localizeValue(
            actions && (
              <footer className={s.modalActions} data-ui="dialog-actions">
                {localizeValue(actions)}
              </footer>
            ),
          )}
        </section>
      </DialogDepth.Provider>
    </div>,
    document.body,
  );
}
