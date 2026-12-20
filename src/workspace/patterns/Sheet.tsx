/**
 * Sheet (spec §5.7): a modal panel docked to the bottom on phone and to the
 * right from 768 px (`side="auto"`); `side="left"` is for one opened from the left menu. Rendered in <body>, so no fixed shell
 * element's stacking context can trap it. Esc, the backdrop and the close
 * button close it; Tab stays inside (`useDialogA11y`, as `common/Modal`).
 * A bottom sheet can opt in to `onSwipeUp` (the phone map peek, g1-map).
 * `side="top"` is for a picker opened from a header (the channel title, the
 * device switcher): it drops down from just under the header holding the
 * button that opened it (or under that button, outside a header), and an
 * upward swipe on its bottom grip closes it.
 * `dismissible={false}` drops all three (must-ack reveals, the forced
 * password change): only the sheet's own controls close it.
 */
import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import { useIsPhone } from '../shell/useIsPhone';
import styles from './Sheet.module.css';

export interface SheetProps {
  open: boolean;
  onClose(): void;
  title: ReactNode;
  side?: 'auto' | 'bottom' | 'right' | 'left' | 'top';
  children: ReactNode;
  footer?: ReactNode;
  /** Buttons in the head, before Close. */
  actions?: ReactNode;
  /** Bottom sheets: called on an upward swipe of at least SWIPE_UP_PX. Keep a visible control for the same action. */
  onSwipeUp?(): void;
  /** false: no close button, and Esc and the backdrop do nothing. Default true. */
  dismissible?: boolean;
  /** The scroll container (the body between head and footer). */
  bodyRef?: Ref<HTMLDivElement>;
}

const ignore = () => {};

/** Open sheets, oldest first: Esc reaches every sheet's document listener, so only the last one may act (CR). */
const openSheets: symbol[] = [];

const SWIPE_UP_PX = 64;
/** An upward swipe on a top sheet's grip this long closes it. */
const GRIP_CLOSE_PX = 40;

/**
 * The last press, so a top sheet can find what opened it when nothing has
 * focus: a tapped button does not take focus in Safari. Read only within OPENER_MS of the press.
 */
let lastPress: { el: Element; at: number } | null = null;
const OPENER_MS = 1000;
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', (e) => {
    if (e.target instanceof Element) lastPress = { el: e.target, at: Date.now() };
  }, true);
}

/** Where a top sheet starts: under the opener's header, else under the opener; 0 if that is past half the screen. */
function openerBottom(): number {
  const focused = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
  const pressed = lastPress && lastPress.el.isConnected && Date.now() - lastPress.at < OPENER_MS ? lastPress.el : null;
  const opener = focused ?? pressed;
  const anchor = opener?.closest('header') ?? opener;
  if (!anchor) return 0;
  const bottom = Math.round(anchor.getBoundingClientRect().bottom);
  return bottom > 0 && bottom <= window.innerHeight / 2 ? bottom : 0;
}

export default function Sheet(props: SheetProps) {
  return props.open ? createPortal(<OpenSheet {...props} />, document.body) : null;
}

/** Mounted only while open: the a11y hook focuses on mount and restores focus on unmount. */
function OpenSheet({ onClose: close, title, side = 'auto', children, footer, actions, onSwipeUp, dismissible = true, bodyRef }: SheetProps) {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const onClose = dismissible ? close : ignore;
  const token = useRef(Symbol('sheet')).current;
  useEffect(() => {
    openSheets.push(token);
    return () => {
      const i = openSheets.indexOf(token);
      if (i >= 0) openSheets.splice(i, 1);
    };
  }, [token]);
  const { contentRef, onKeyDown } = useDialogA11y(() => {
    if (openSheets[openSheets.length - 1] === token) onClose();
  });
  const titleId = useId();
  const docked = side === 'auto' ? (isPhone ? 'bottom' : 'right') : side;
  const top = docked === 'top';
  // Measured once, as the sheet opens: the opener is still focused or just pressed.
  const [dropAt] = useState(() => (top ? openerBottom() : 0));
  const swipe = docked === 'bottom' ? onSwipeUp : undefined;
  const startY = useRef<number | null>(null);
  const gripY = useRef<number | null>(null);
  // The press starts on the sheet; the release is read on the layer, since a swipe can end above the sheet.
  const onPointerUp = (e: PointerEvent) => {
    if (swipe && startY.current !== null && startY.current - e.clientY >= SWIPE_UP_PX) swipe();
    startY.current = null;
    if (gripY.current !== null && gripY.current - e.clientY >= GRIP_CLOSE_PX) onClose();
    gripY.current = null;
  };
  const topStyle = top ? ({ top: `${dropAt}px`, '--sheet-top': `${dropAt}px` } as CSSProperties) : undefined;

  return (
    <div
      className={styles.layer}
      onPointerUp={swipe || top ? onPointerUp : undefined}
      onPointerCancel={swipe || top ? () => { startY.current = null; gripY.current = null; } : undefined}
    >
      <div className={styles.backdrop} onClick={onClose} data-testid="sheet-backdrop" aria-hidden="true" />
      <div
        ref={contentRef}
        className={styles.sheet}
        data-side={docked}
        data-at-top={top && dropAt === 0 ? '' : undefined}
        style={topStyle}
        data-swipe={swipe ? '' : undefined}
        onPointerDown={
          // React bubbles events out of a sheet opened from this one (a portal); only a press on this sheet counts.
          swipe && ((e) => { if (e.currentTarget.contains(e.target as Node)) startY.current = e.clientY; })
        }
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        {docked === 'bottom' && <span className={styles.handle} aria-hidden="true" />}
        <div className={styles.head}>
          <h2 id={titleId} className={styles.title}>{title}</h2>
          {actions}
          {dismissible && (
            <button type="button" className={styles.close} onClick={onClose} aria-label={t('common.close')}>
              <UiIcon name="close" size={20} />
            </button>
          )}
        </div>
        <div className={styles.body} ref={bodyRef}>{children}</div>
        {footer && <div className={styles.footer}>{footer}</div>}
        {top && dismissible && (
          <div
            className={styles.grip}
            data-testid="sheet-grip"
            aria-hidden="true"
            onPointerDown={(e) => { gripY.current = e.clientY; }}
          >
            <span className={styles.handle} />
          </div>
        )}
      </div>
    </div>
  );
}
