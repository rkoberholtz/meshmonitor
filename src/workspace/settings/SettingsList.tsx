/**
 * A device's settings list (boards b-set-p1-list, 12-06, b-set-d2; note
 * s12n0): PINNED (the user's pins, Task 5.4 adds pinning), then the pages
 * under what they are about (SECTIONS), with the same headings for Meshtastic
 * and MeshCore. Each page's own line says where it saves. Of the modules, the
 * ones that are on, changed or open are listed; All modules has the rest. A
 * heading whose pages the viewer may only look at says "View only".
 *
 * Its search field (Task 5.4) filters this list to the device's categories
 * that match (label and today's section keywords) and offers "Search
 * everywhere", which opens ⌘, settings search with the same words.
 *
 * - `sidebar`: the desktop sidebar in settings mode, headed "← <Device> / Settings".
 * - `page`: the phone list page, headed "‹ Home  <Device>".
 * - `menu`: under Device Configuration in the labelled main menu, with no head
 *   (the entry is one). Each group folds: the open page's group and Pinned
 *   start open, the rest closed; search results are never folded.
 *
 * An admin on a Meshtastic radio picks what the settings configure under the
 * head ("Configuring This radio ▾", Task 5.9). On a remote node the list is
 * that node's (b-set-d6): what today's Admin Commands offers there, each
 * category's last Send to node (Sending…, Sent, No reply), and Remote only
 * (Node management, Remote console); pages about this server are not listed.
 */
import { useId, useMemo, useState, useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UiIcon, type UiIconName } from '../../components/icons';
import { useAuth } from '../../contexts/AuthContext';
import { matchesQuery, tokenize } from '../../components/search/configSearchMatch';
import bar from '../patterns/PhoneBar.module.css';
import { useShellDevices } from '../shell/shellDevices';
import { useIsPhone } from '../shell/useIsPhone';
import { isMac } from './kit/useFieldRegistry';
import { usePins } from './usePins';
import {
  SECTIONS,
  categoryIndex,
  readOnlyFor,
  reticulumFacts,
  resolveSettingsPath,
  type CategoryDef,
} from './categories';
import { useVisibleCategories } from './useVisibleCategories';
import TargetPickerTrigger from './remote/TargetPickerTrigger';
import { meshcoreCategoryKeywords } from '../meshcore/settings/meshcoreSearch';
import { useRemoteEntry } from './remote/remoteTargetStore';
import { useCategoryEdits, useModuleStates } from './settingsListStore';
import styles from './SettingsList.module.css';

const ICONS: Record<string, UiIconName> = {
  identity: 'identity',
  lora: 'radioSignal',
  channels: 'channels',
  security: 'security',
  hardware: 'configuration',
  modules: 'package',
  maintenance: 'wrench',
  'mqtt-bridge': 'server',
  'node-display': 'nodes',
  telemetry: 'telemetry',
  notifications: 'notifications',
  'packet-monitor': 'activity',
  'pki-dm': 'key',
  data: 'database',
  'device/position': 'location',
  'device/power': 'zap',
  'device/display': 'visibility',
  'device/network': 'globe',
  'maintenance/backup': 'database',
  'maintenance/danger': 'power',
  reset: 'power',
  'coverage-recording': 'radio',
  console: 'terminal',
  // A MeshCore device's pages (Task 7.4, board 8-22).
  name: 'identity',
  radio: 'radioSignal',
  'path-scope': 'route',
  contacts: 'user',
  observer: 'server',
  adverts: 'announcement',
  clock: 'time',
  connection: 'link',
  'receive-only': 'visibilityOff',
  reactions: 'reaction',
  display: 'visibility',
  filters: 'filter',
  // A Reticulum device's pages (Task 7.6, board 9-13).
  'lxmf-identity': 'identity',
  rnode: 'radio',
};

interface Row {
  key: string;
  to: string;
  label: string;
  icon: UiIconName;
  tone: 'pin' | 'radio' | 'device' | 'meshmonitor';
  active: boolean;
  chevron: boolean;
  /** The viewer may only look (shown per row when its group is mixed). */
  readOnly: boolean;
  /** Queued radio edits it holds: "2 edits" after the label. */
  edits?: number;
  /** A module's On or Off, or how many of the group's are on. */
  state?: string;
  /** A remote category's last Send to node. */
  status?: { text: string; tone: string };
  /** What the page holds now (a MeshCore device's list page, 8-22). */
  summary?: string;
  /** A short tag after the label (a Reticulum device's "own mode", 9-06). */
  tag?: string;
  /** Leaves the device's settings (a Reticulum device's Global Settings, 9-13). */
  external?: boolean;
}

export interface SettingsListProps {
  sourceId: string;
  sourceName: string;
  sourceType: string;
  variant: 'sidebar' | 'page' | 'menu';
  /** Under the device's name (its advert buttons). */
  underHead?: ReactNode;
  /** Called after a row is followed (closes the drawer). */
  onNavigate?: () => void;
  /** `sidebar` beside the labelled menu: puts the list back in the menu (its fold button). */
  onFold?: () => void;
}

export default function SettingsList({ sourceId, sourceName, sourceType, variant, onNavigate, underHead, onFold }: SettingsListProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { hasPermission, authStatus } = useAuth();
  const remote = useRemoteEntry(sourceId);
  // Today's remote admin: an admin on a Meshtastic radio; remote_admin:write on a MeshCore device (Task 7.3).
  const meshcore = sourceType === 'meshcore';
  // A Reticulum device (Task 7.6): its two pages, RNode radio in own mode only, and one Global Settings link.
  const reticulum = sourceType === 'reticulum';
  const { sources } = useShellDevices();
  const rnsFacts = reticulum ? reticulumFacts(sources.find((s) => s.id === sourceId)?.config) : undefined;
  // A MeshCore device's pages follow its role, which its settings frame reads (Task 7.4).
  const { categories } = useVisibleCategories(sourceId, sourceType, !!remote.node, meshcore ? remote.device ?? undefined : undefined, rnsFacts);
  const canPick = meshcore
    ? hasPermission('remote_admin', 'write', { sourceId })
    : authStatus?.user?.isAdmin === true && sourceType === 'meshtastic_tcp';
  const SENT: Record<string, string> = {
    sending: 'workspace.settings.remote.sent_waiting',
    sent: 'workspace.settings.remote.sent',
    noReply: 'workspace.settings.remote.no_reply',
  };
  const { pins } = usePins();
  const isPhone = useIsPhone();
  const { openSettingsSearch } = useShellDevices();
  const [query, setQuery] = useState('');
  // A query belongs to the page it was typed on: any move to another one (rail, link, Back) ends it.
  useEffect(() => setQuery(''), [pathname]);
  const fieldId = useId();
  const keywords = useMemo(
    () => (meshcore ? meshcoreCategoryKeywords() : new Map(categoryIndex().map((c) => [c.id, c.keywords.join(' ')]))),
    [meshcore],
  );
  const device = `/source/${encodeURIComponent(sourceId)}`;
  const base = `${device}/settings`;
  const rest = pathname.startsWith(`${base}/`) ? pathname.slice(base.length + 1) : '';
  const open = resolveSettingsPath(rest);
  // This device's definition of an id (a MeshCore page may share a Meshtastic page's id).
  const visible = new Map(categories.map((c) => [c.id, c]));
  const openId = open.categoryId;
  const canRemote = hasPermission('remote_admin', 'write', { sourceId });
  const edits = useCategoryEdits(sourceId);
  const moduleStates = useModuleStates(sourceId);

  const row = (c: CategoryDef, tone: Row['tone'], withState = false): Row => ({
    key: c.id,
    to: `${base}/${c.id}`,
    label: t(c.labelKey),
    icon: ICONS[c.id] ?? ICONS[c.section ?? ''] ?? 'settings',
    tone,
    active: openId === c.id,
    chevron: false,
    readOnly: meshcore && remote.node ? !canRemote : readOnlyFor(c, hasPermission, sourceId),
    status: remote.sent[c.id] ? { text: t(SENT[remote.sent[c.id]]), tone: remote.sent[c.id] } : undefined,
    summary: meshcore && !remote.node ? remote.device?.summaries[c.id] : undefined,
    tag: reticulum && c.id === 'rnode' ? t('workspace.reticulum.settings.own_mode') : undefined,
    edits: edits.get(c.id),
    state: withState && moduleStates.has(c.id) ? t(moduleStates.get(c.id) ? 'workspace.settings.tag_on' : 'workspace.settings.tag_off') : undefined,
  });

  const pinned: Row[] = pins
    .filter((id) => visible.has(id))
    .map((id) => ({ ...row(visible.get(id)!, 'pin'), key: `pin:${id}`, icon: 'favorite', active: false }));

  const tone = (c: CategoryDef): Row['tone'] => (c.scope === 'meshmonitor' ? 'meshmonitor' : c.section === 'hardware' || c.section === 'modules' ? 'device' : 'radio');
  // A Reticulum device's few pages, and a MeshCore target's, stay under where they are.
  const flat = reticulum || (meshcore && !!remote.node);
  const radio = flat ? categories.filter((c) => c.scope !== 'meshmonitor').map((c) => row(c, 'radio')) : [];
  const meshmonitor: Row[] = flat
    ? [
        ...categories.filter((c) => c.scope === 'meshmonitor').map((c) => row(c, 'meshmonitor')),
        // A Reticulum device's other MeshMonitor settings are today's Settings view: one link there.
        ...(reticulum
          ? [{ key: 'global', to: '/server/reticulum', label: t('nav.global_settings'), icon: 'settings', tone: 'meshmonitor', active: false, chevron: false, readOnly: false, external: true } as Row]
          : []),
      ]
    : [];
  const sections = flat
    ? []
    : SECTIONS.map((section) => {
        const all = categories.filter((c) => c.section === section);
        // Of the modules: the ones that are on, changed or open, after the page that has them all.
        const listed = section === 'modules' ? all.filter((c) => moduleStates.get(c.id) || edits.has(c.id) || c.id === openId) : all;
        const rows = listed.map((c) => row(c, tone(c), true));
        if (section === 'modules' && all.length > 0) {
          const on = all.filter((c) => moduleStates.get(c.id)).length;
          rows.unshift({
            key: 'modules',
            to: `${base}/modules`,
            label: t('workspace.settings.all_modules'),
            icon: ICONS.modules,
            tone: 'device',
            active: open.group === 'modules',
            chevron: false,
            readOnly: all.every((c) => readOnlyFor(c, hasPermission, sourceId)),
            state: moduleStates.size > 0 ? t('workspace.settings.modules_on', { count: on }) : undefined,
          });
        }
        return { section, rows };
      });

  const sidebar = variant !== 'page';
  const inMenu = variant === 'menu';
  const tokens = tokenize(query);
  const found = categories
    .filter((c) => matchesQuery(`${t(c.labelKey)} ${keywords.get(c.id) ?? ''}`, tokens))
    .map((c) => row(c, tone(c)));
  const placeholder = isPhone ? t('config_search.title') : t('workspace.settings.search.device_placeholder', { device: sourceName });
  const followed = () => {
    setQuery('');
    onNavigate?.();
  };
  const Root = sidebar ? 'div' : 'main';
  return (
    <Root className={styles.frame} data-variant={variant}>
      {!inMenu && <div className={sidebar ? styles.head : `${bar.bar} ${styles.head}`}>
        {sidebar ? (
          <Link to={device} className={styles.back} data-testid="settings-back" onClick={onNavigate}>
            <UiIcon name="back" size={20} />
            <span className={styles.headText}>
              <span className={styles.title} title={sourceName}>{sourceName}</span>
              <span className={styles.subtitle}>{t('nav.settings')}</span>
            </span>
          </Link>
        ) : (
          <>
            <Link to={device} className={`${bar.back} ${styles.pageBack}`} data-testid="settings-back">
              <UiIcon name="back" size={22} />
              <span className={bar.label}>{t('workspace.tabs.home')}</span>
            </Link>
            <h1 className={`${bar.title} ${styles.pageTitle}`}>{sourceName}</h1>
          </>
        )}
        {sidebar && onFold && (
          <button type="button" className={styles.fold} onClick={onFold} aria-label={t('workspace.menu.fold_list')} title={t('workspace.menu.fold_list')}>
            <UiIcon name="panelLeftClose" size={18} />
          </button>
        )}
      </div>}
      {underHead}
      {canPick && (
        <div className={styles.picker}>
          <TargetPickerTrigger sourceId={sourceId} />
        </div>
      )}
      <div className={styles.search}>
        <UiIcon name="search" size={16} />
        <label htmlFor={fieldId} className={styles.srOnly}>{t('config_search.title')}</label>
        <input
          id={fieldId}
          type="search"
          className={styles.searchInput}
          value={query}
          placeholder={placeholder}
          title={placeholder}
          onChange={(e) => setQuery(e.target.value)}
        />
        {!isPhone && (
          <kbd className={styles.kbd}>
            {t(isMac() ? 'workspace.settings.search.shortcut_mac' : 'workspace.settings.search.shortcut_other')}
          </kbd>
        )}
      </div>
      <nav className={styles.body} aria-label={t('nav.settings')}>
        {tokens.length > 0 ? (
          <>
            {found.length > 0 ? (
              <Section title={t('workspace.settings.categories')} rows={found} sidebar={sidebar} onNavigate={followed} />
            ) : (
              <p className={styles.empty}>{t('config_search.no_sections')}</p>
            )}
            {openSettingsSearch && (
              <button type="button" className={styles.everywhere} onClick={() => openSettingsSearch(query)}>
                <UiIcon name="search" size={16} />
                <span className={styles.label}>{t('workspace.settings.search.everywhere')}</span>
                <UiIcon name="chevronRight" size={16} />
              </button>
            )}
          </>
        ) : (
          <>
            <Section title={t('workspace.settings.pinned')} rows={pinned} sidebar={sidebar} onNavigate={onNavigate} fold={inMenu ? 'open' : undefined} />
            <Section
              title={
                remote.node
                  ? t('workspace.settings.remote.on_node', { name: remote.node.longName })
                  : t(reticulum ? 'workspace.reticulum.settings.on_node' : 'workspace.settings.on_radio')
              }
              rows={radio}
              sidebar={sidebar}
              count={reticulum}
              note={reticulum && !sidebar ? t('workspace.reticulum.settings.rnode_note') : undefined}
              onNavigate={onNavigate}
              fold={inMenu ? 'closed' : undefined}
            />
            {sections.map((s) => (
              <Section key={s.section} title={t(`workspace.settings.section.${s.section}`)} rows={s.rows} sidebar={sidebar} onNavigate={onNavigate} fold={inMenu ? 'closed' : undefined} />
            ))}
            <Section
              title={t('workspace.settings.in_meshmonitor')}
              rows={meshmonitor}
              sidebar={sidebar}
              note={reticulum && !sidebar ? t('workspace.reticulum.settings.global_note') : undefined}
              onNavigate={onNavigate}
              fold={inMenu ? 'closed' : undefined}
            />
            {remote.session && (
              // A MeshCore target's admin session (board 8-06).
              <section className={styles.section}>
                <h2 className={styles.sectionTitle}>{t('workspace.meshcore.remote.session')}</h2>
                <p className={styles.session}>
                  <span className={styles.sessionDot} data-on={remote.session.loggedIn || undefined} aria-hidden="true" />
                  <span className={styles.sessionLabel}>{t('workspace.meshcore.remote.admin_session')}</span>
                  <span className={styles.sessionStatus} data-on={remote.session.loggedIn || undefined}>{remote.session.status}</span>
                </p>
              </section>
            )}
          </>
        )}
      </nav>
    </Root>
  );
}

/**
 * "View only" beside the group when the viewer may only look at all of it, else beside each such row.
 * `count`: the phone list page says how many pages the group holds (8-22: "On the radio · 12").
 */
function Section({ title, rows, sidebar, count, note, onNavigate, fold }: {
  title: string;
  rows: Row[];
  sidebar: boolean;
  count?: boolean;
  note?: string;
  onNavigate?: () => void;
  /** In the main menu the group folds: how it starts (the open page's group is always open). */
  fold?: 'open' | 'closed';
}) {
  const { t } = useTranslation();
  const id = useId();
  const hasActive = rows.some((r) => r.active);
  const [open, setOpen] = useState(fold !== 'closed' || hasActive);
  // Following a link into a folded group opens it.
  useEffect(() => {
    if (hasActive) setOpen(true);
  }, [hasActive]);
  if (rows.length === 0) return null;
  const viewOnly = rows.every((r) => r.readOnly);
  const shown = !fold || open;
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>
        {fold ? (
          <button type="button" className={styles.groupToggle} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <span id={id}>{title}</span>
            <UiIcon name={open ? 'chevronDown' : 'chevronRight'} size={14} />
          </button>
        ) : (
          <span id={id}>{count && !sidebar ? `${title} · ${rows.length}` : title}</span>
        )}
        {viewOnly && <span className={styles.viewOnly}>{t('workspace.settings.view_only')}</span>}
      </h2>
      {shown && <ul className={styles.list} aria-labelledby={id}>
        {rows.map((r) => (
          <li key={r.key}>
            <Link
              to={r.to}
              className={styles.row}
              aria-current={r.active ? 'page' : undefined}
              onClick={() => {
                // The open category has no new hash for the shell's bridge to see; SectionNav still wants one to scroll back.
                if (r.active) window.dispatchEvent(new HashChangeEvent('hashchange'));
                onNavigate?.();
              }}
            >
              {!sidebar && (
                <span className={styles.tile} data-tone={r.tone} aria-hidden="true">
                  <UiIcon name={r.icon} size={20} />
                </span>
              )}
              {sidebar && r.tone === 'pin' && <UiIcon name="favorite" size={14} />}
              <span className={styles.label}>{r.label}</span>
              {r.edits && <span className={styles.edits}>{t('workspace.settings.edit_count', { count: r.edits })}</span>}
              {r.state && <span className={styles.state}>{r.state}</span>}
              {r.tag && <span className={styles.tag}>{r.tag}</span>}
              {r.summary && !sidebar && <span className={styles.summary}>{r.summary}</span>}
              {r.status && <span className={styles.status} data-tone={r.status.tone}>{r.status.text}</span>}
              {!viewOnly && r.readOnly && <span className={styles.viewOnly}>{t('workspace.settings.view_only')}</span>}
              {r.external && <UiIcon name="link" size={16} />}
              {(r.chevron || !sidebar) && <UiIcon name="chevronRight" size={sidebar ? 16 : 20} />}
            </Link>
          </li>
        ))}
      </ul>}
      {note && shown && (
        <p className={styles.note}>
          <UiIcon name="info" size={16} />
          <span>{note}</span>
        </p>
      )}
    </section>
  );
}
