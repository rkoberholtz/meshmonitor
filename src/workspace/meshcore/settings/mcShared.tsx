/**
 * What a MeshCore device's settings pages share (Task 7.4): the device as the
 * screen's one useMeshCore holds it, today's grants for it, and the page's
 * own save dock (s8n4: each page saves with its own bar, as Radio on 8-08).
 */
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import SendsLine from '../../patterns/SendsLine';
import LeaveGuard from '../../settings/LeaveGuard';
import { useIsPhone } from '../../shell/useIsPhone';
import { RuntimeContext } from '../runtime';
import { useMcDevice } from './useMcDevice';
import bar from '../../settings/RadioSaveBar.module.css';
import styles from './McSettings.module.css';

/** A page's column; `data-phone` gives its controls the phone's 44 px targets. */
export function McPage({ children }: { children: ReactNode }) {
  const isPhone = useIsPhone();
  return (
    <div className={styles.page} data-phone={isPhone || undefined}>
      {children}
    </div>
  );
}

/**
 * Today's notes at the top of a Device Configuration page: not connected, no
 * write grant. On a joined page the page says them once (`page`), not each part.
 */
export function DeviceNotes({ page = false }: { page?: boolean }) {
  const { t } = useTranslation();
  const d = useMcDevice();
  const joined = useContext(DockGroupContext) !== null;
  if (joined && !page) return null;
  return (
    <>
      {!d.connected && <p className={styles.note} role="status">{t('meshcore.config.not_connected')}</p>}
      {!d.canWriteConfig && <p className={styles.note} role="status">{t('meshcore.config.permission_denied')}</p>}
    </>
  );
}

export interface McDockProps {
  /** The changed fields, by today's labels; the dock shows while there are any. */
  changes: string[];
  /** The page's name: "3 changes in Radio". */
  page: string;
  /** Only where saving has a cost or a consequence worth a warning (the radio's settings). */
  sends?: ReactNode;
  saveLabel: string;
  saving: boolean;
  /** Save stays off (an invalid field, no grant, not connected). */
  blocked: boolean;
  error?: string | null;
  /** Resolves when the save is done, so a joined page's saves run one after the other. */
  onSave(): void | Promise<void>;
  onDiscard(): void;
  /** The device, outside a MeshCore screen (a Reticulum page, Task 7.6). */
  sourceId?: string;
}

/**
 * A page's save dock (8-08): "N changes in <page>", what saving does with its
 * Sends line, Discard and the page's own Save. One press, one save. While it
 * holds changes, a link out of the page asks first (LeaveGuard).
 */
export function McDock(props: McDockProps) {
  const group = useContext(DockGroupContext);
  return group ? <GroupedDock group={group} {...props} /> : <Dock {...props} />;
}

interface DockGroup {
  set(id: string, dock: McDockProps | null): void;
}
const DockGroupContext = createContext<DockGroup | null>(null);

/** What the one dock shows of a part: it redraws when this changes. The handlers are read when pressed. */
const dockFace = (d: McDockProps) => JSON.stringify([d.changes, d.page, typeof d.sends === 'string' ? d.sends : '', d.saveLabel, d.saving, d.blocked, d.error ?? null]);

function GroupedDock({ group, ...dock }: McDockProps & { group: DockGroup }) {
  const id = useId();
  useEffect(() => group.set(id, dock));
  useEffect(() => () => group.set(id, null), [group, id]);
  return null;
}

/**
 * A joined page's parts under one save dock and one leave guard: it lists
 * every part's changes, and Save runs each changed part's own save in turn
 * (the radio takes one write at a time).
 */
export function McDockGroup({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const docks = useRef(new Map<string, McDockProps>());
  const [, redraw] = useState('');
  const [running, setRunning] = useState(false);
  const set = useCallback((id: string, dock: McDockProps | null) => {
    if (dock) docks.current.set(id, dock);
    else docks.current.delete(id);
    redraw([...docks.current.values()].map(dockFace).join());
  }, []);
  const group = useMemo(() => ({ set }), [set]);
  const open = [...docks.current.values()].filter((d) => d.changes.length > 0 || d.error);
  const save = async () => {
    setRunning(true);
    try {
      for (const [id, d] of [...docks.current]) if (d.changes.length > 0) await (docks.current.get(id) ?? d).onSave();
    } finally {
      setRunning(false);
    }
  };
  const sends = [...new Set(open.map((d) => d.sends))].filter(Boolean);
  return (
    <DockGroupContext.Provider value={group}>
      {children}
      <Dock
        changes={open.flatMap((d) => d.changes)}
        page={open.map((d) => d.page).join(', ')}
        sends={sends.length ? sends.map((s, i) => <span key={i}>{i > 0 && ' '}{s}</span>) : undefined}
        saveLabel={open.length === 1 ? open[0].saveLabel : t('common.save', 'Save')}
        saving={running || open.some((d) => d.saving)}
        blocked={open.some((d) => d.changes.length > 0 && d.blocked)}
        error={open.map((d) => d.error).filter(Boolean).join(' ') || null}
        onSave={save}
        onDiscard={() => open.forEach((d) => d.onDiscard())}
      />
    </DockGroupContext.Provider>
  );
}

function Dock({ changes, page, sends, saveLabel, saving, blocked, error, onSave, onDiscard, sourceId: device }: McDockProps) {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const runtime = useContext(RuntimeContext);
  const sourceId = device ?? runtime?.sourceId ?? '';
  const { pathname } = useLocation();
  const count = changes.length;
  const base = `/source/${encodeURIComponent(sourceId)}/settings`;
  // Mounted with or without edits, in one place in the tree, so the guard pops its Back placeholder when the edits clear.
  const guard = <LeaveGuard key="leave-guard" base={base} pending={count > 0 ? { scope: pathname, title: page, changes, discard: onDiscard } : null} />;
  if (count === 0 && !error) return <>{guard}</>;
  const title = t('workspace.settings.savebar.changes_in', { count, names: page });
  const save = (
    <button type="button" className={bar.save} disabled={blocked || saving || count === 0} aria-busy={saving || undefined} onClick={() => void onSave()}>
      {saving ? t('meshcore.config.saving') : saveLabel}
    </button>
  );
  const discard = (
    <button type="button" className={isPhone ? bar.secondary : bar.plain} disabled={saving || count === 0} onClick={onDiscard}>
      {t('workspace.settings.savebar.discard')}
    </button>
  );
  return (
    <>
      {isPhone && <div className={bar.spacer} aria-hidden="true" />}
      <section className={bar.bar} data-phone={isPhone || undefined} aria-label={t('workspace.settings.savebar.label')}>
        {isPhone ? (
          <>
            {count > 0 && <span className={bar.title}>{title}</span>}
            {sends && <SendsLine>{sends}</SendsLine>}
            <div className={bar.buttons}>
              {discard}
              {save}
            </div>
          </>
        ) : (
          <div className={bar.row}>
            <div className={bar.text}>
              {count > 0 && <span className={bar.title}>{title}</span>}
              {sends && <SendsLine>{sends}</SendsLine>}
            </div>
            {discard}
            {save}
          </div>
        )}
        {error && <p className={bar.error} role="alert">{error}</p>}
      </section>
      {guard}
    </>
  );
}
