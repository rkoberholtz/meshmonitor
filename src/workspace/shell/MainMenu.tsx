/**
 * The labelled main menu (`workspace.navigation` = `menu`), in the device
 * rail's place: the Overview, the open device and a switcher, message search,
 * every page of that device by name in groups, then the account. Channels and
 * Messages open their list in a pane beside it (ListPane). A MeshCore device
 * has the same menu, with its Rooms (MeshCoreItems).
 *
 * Without an open device it lists the all-devices pages. Reticulum and
 * region-feed devices bring their own list (tools, channels, contacts), the
 * same one the sidebar shows.
 *
 * At 768–1023 px (a tablet held upright) it is slim: the name sits under the
 * icon, and an item whose page has a list opens that list over the page.
 */
import { createContext, lazy, Suspense, useContext, useState, type MouseEvent, type ReactNode } from 'react';
import type { TFunction } from 'i18next';
import { Link, matchPath, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import { UiIcon, type UiIconName } from '../../components/icons';
import { deviceConfigurationNav, globalSettingsNav, mapNav } from '../../components/nav/sourceNavEntries';
import { visibleMeshCoreViews, type MeshCoreView } from '../../components/MeshCore/meshCoreViewAccess';
import PublicInstanceNotice from '../../components/PublicInstanceNotice';
import { isMeshCoreMqttFedSourceType } from '../../utils/meshcoreSourceTypes';
import { SignInDialog } from '../auth/SignInCard';
import { useMeshCoreLists } from '../meshcore/useMeshCoreLists';
import { deviceFill } from '../patterns/deviceFill';
import RowMenu from '../patterns/RowMenu';
import { useOverviewTools } from '../overview/overviewTools';
import { isInstallToolPath } from '../server/serverEntries';
import { isMac } from '../settings/kit/useFieldRegistry';
import { useDeviceTools } from '../tools/deviceTools';
import DeviceSwitcherSheet from './DeviceSwitcherSheet';
import AdvertRow from './AdvertRow';
import { DeviceTools } from './DeviceSidebar';
import { deviceLine, isMeshtasticFamily, isReceiveOnly, overviewStatus, useDeviceTab } from './deviceTabs';
import { lastChannel, lastRoom } from './lastChannel';
import { useOpenDeviceUnread } from './shellUnread';
import { useDeviceTarget } from './useDeviceTarget';
import { useMqttSendingIds } from './useMqttSendingIds';
import { abbrevOf, type WorkspaceSource } from './useWorkspaceSources';
import frame from './DeviceSidebar.module.css';
import styles from './MainMenu.module.css';

const RegionFeedSidebar = lazy(() => import('../meshcore/RegionFeedSidebar.tsx'));
const ReticulumSidebar = lazy(() => import('../reticulum/ReticulumSidebar.tsx'));

interface Item {
  key: string;
  to: string | null;
  label: string;
  icon: UiIconName;
  unread?: number;
  /** Further paths this item is the current place on. */
  alsoOn?: string[];
  /** Its page has a list, which the slim menu opens over the page. */
  list?: boolean;
}

export interface SlimMenu {
  /** The list is open now. */
  open: boolean;
  /** An item with a list was pressed; `here` when its page is already the open one. */
  onList(e: MouseEvent<HTMLElement>, here: boolean): void;
}

/** Null on the full menu. */
const SlimContext = createContext<SlimMenu | null>(null);

interface MainMenuProps {
  sources: WorkspaceSource[];
  /** The device the menu is for: the open one, or the last one on Server and You pages. */
  source: WorkspaceSource | null;
  openId: string | null;
  onSearch: (() => void) | null;
  slim?: SlimMenu | null;
  /** An all-devices page is open: the menu lists those pages and the devices. */
  overview?: boolean;
}

/** "4 of 5 connected", over the enabled devices the viewer can read. */
const connectedOf = (t: TFunction, sources: WorkspaceSource[]) => {
  const enabled = sources.filter((s) => s.status !== 'disabled');
  return t('workspace.menu.connected_of', { connected: enabled.filter((s) => s.status === 'connected').length, total: enabled.length });
};

const sum = (counts: Record<string, number> | undefined) => Object.values(counts ?? {}).reduce((a, n) => a + n, 0);

export default function MainMenu({ sources, source, openId, onSearch, slim = null, overview = false }: MainMenuProps) {
  const { t } = useTranslation();
  const [switching, setSwitching] = useState(false);
  const [mac] = useState(isMac);
  const all = !source && overview;
  const name = source?.name ?? t(all ? 'workspace.overview.all_devices' : 'workspace.shell.devices');
  // Unread on the devices you are not looking at; the open one's is on its own rows. The Overview lists every device's own.
  const elsewhere = all ? 0 : sources.filter((s) => s.status !== 'disabled' && s.id !== source?.id).reduce((a, s) => a + s.unread, 0);

  return (
    <SlimContext.Provider value={slim}>
    <nav className={styles.menu} data-slim={slim ? '' : undefined} aria-label={t('workspace.menu.label')}>
      {/* Above the device: it spans them all. Without one, the pages below are the Overview's own. */}
      {(source || overview) && (
        <Link
          to="/overview"
          className={`${slim ? styles.slimRow : frame.row} ${styles.overview} ${all ? styles.overviewOn : ''}`}
          aria-current={all ? 'true' : undefined}
        >
          <UiIcon name="globe" size={slim ? 20 : 18} />
          <span className={slim ? styles.slimLabel : frame.label}>{t('workspace.shell.overview')}</span>
        </Link>
      )}
      <button
        type="button"
        className={styles.switcher}
        aria-haspopup="dialog"
        aria-label={t('workspace.menu.switch_device', { name }) + (elsewhere > 0 ? t('workspace.shell.unread_suffix', { count: elsewhere }) : '')}
        onClick={() => setSwitching(true)}
      >
        {source ? (
          <span className={styles.square} style={deviceFill(source.colorToken)} aria-hidden="true">{source.abbrev}</span>
        ) : (
          <span className={`${styles.square} ${styles.plain}`} aria-hidden="true"><UiIcon name={all ? 'globe' : 'dashboard'} size={18} /></span>
        )}
        {!slim && (
          <span className={styles.switcherText}>
            <span className={styles.switcherName} title={name}>{name}</span>
            {all && <span className={styles.switcherSub}>{connectedOf(t, sources)}</span>}
          </span>
        )}
        {elsewhere > 0 && <Badge count={elsewhere} />}
        <UiIcon name="chevronDown" size={slim ? 14 : 18} />
      </button>
      <DeviceSwitcherSheet open={switching} onClose={() => setSwitching(false)} sources={sources} openId={openId} overviewActive={null} side="left" />
      {source ? <div className={styles.status}><DeviceTools source={source} dotOnly={!!slim} noSettings /></div> : !slim && !all && <p className={styles.summary}>{overviewStatus(t, sources)}</p>}
      {source && <AdvertRow source={source} variant={slim ? 'slim' : 'row'} />}

      <div className={styles.body}>
        {onSearch && (
          <button type="button" className={slim ? `${styles.slimRow} ${styles.slimButton}` : frame.search} aria-label={slim ? t('search.title') : undefined} onClick={onSearch}>
            <UiIcon name="search" size={slim ? 20 : 16} />
            <span className={slim ? styles.slimLabel : frame.label}>{t(slim ? 'common.search' : 'search.title')}</span>
            {!slim && <kbd className={frame.kbd}>{t(mac ? 'workspace.search.shortcut_mac' : 'workspace.search.shortcut_other')}</kbd>}
          </button>
        )}
        {source ? <DeviceItems key={source.id} source={source} /> : <OverviewItems />}
        {all && !slim && <OverviewDevices sources={sources} />}
      </div>
      <Account />
    </nav>
    </SlimContext.Provider>
  );
}

function DeviceItems({ source }: { source: WorkspaceSource }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const tab = useDeviceTab(source);
  const tools = useDeviceTools(source.id, source.type);
  const { data: unread } = useOpenDeviceUnread(source.id);
  const slim = useContext(SlimContext);

  if (source.type === 'meshcore') return <MeshCoreItems source={source} />;
  if (!isMeshtasticFamily(source.type)) {
    // Its own list holds full rows, so the slim menu opens it over the page.
    if (slim) {
      const base = `/source/${encodeURIComponent(source.id)}`;
      return <Group title={source.name} pathname={pathname} items={[{ key: 'pages', to: base, label: t('workspace.menu.pages'), icon: 'menu', alsoOn: [`${base}/*`], list: true }]} />;
    }
    const Own = isMeshCoreMqttFedSourceType(source.type) ? RegionFeedSidebar : ReticulumSidebar;
    return <Suspense fallback={null}><Own source={source} /></Suspense>;
  }

  const at = (page: string) => `/source/:sourceId/${page}`;
  const toolItems = tools.map((tool): Item => ({ ...tool, alsoOn: [at(`${tool.key}/*`)] }));
  return (
    <>
      <Group
        title={t('workspace.menu.monitor')}
        pathname={pathname}
        items={[
          { key: 'map', to: tab('map'), label: mapNav(t).label, icon: 'map' },
          { key: 'nodes', to: tab('nodes'), label: t('nodes.title'), icon: 'radioSignal', alsoOn: [at('node/*')] },
          { key: 'channels', to: tab('channels'), label: t('channels.title'), icon: 'channels', unread: sum(unread?.channels), alsoOn: [at('channel/*')], list: true },
          { key: 'dms', to: tab('dms'), label: t('workspace.menu.messages'), icon: 'messages', unread: sum(unread?.directMessages), alsoOn: [at('dm/*')], list: true },
          { key: 'dashboard', to: tab('dashboard'), label: t('nav.dashboard'), icon: 'dashboard' },
          ...toolItems.filter((i) => i.key !== 'security'),
        ]}
      />
      <Group
        title={t('workspace.menu.configure')}
        pathname={pathname}
        items={[
          { key: 'config', to: tab('config'), label: deviceConfigurationNav(t).label, icon: 'configuration', alsoOn: [at('settings/*')], list: true },
          { key: 'automation', to: tab('automation'), label: t('nav.automation'), icon: 'bot', alsoOn: [at('automation/*')] },
          ...toolItems.filter((i) => i.key === 'security'),
        ]}
      />
      <PublicInstanceNotice />
    </>
  );
}

/**
 * A MeshCore device's pages, in the Meshtastic menu's order and words. Channels
 * and Rooms lead to the one last open, else the first listed. Their counts are
 * conversations with something unread, as MeshCore keeps no message count.
 */
function MeshCoreItems({ source }: { source: WorkspaceSource }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { authStatus, hasPermission } = useAuth();
  const tab = useDeviceTab(source);
  const lists = useMeshCoreLists(source.id, source.status === 'connected');
  const visible = visibleMeshCoreViews({
    canRead: (resource) => hasPermission(resource, 'read', { sourceId: source.id }),
    isAuthenticated: authStatus?.authenticated ?? false,
  });
  const base = `/source/${encodeURIComponent(source.id)}`;
  const at = (...pages: string[]) => pages.map((page) => `/source/:sourceId/${page}`);
  const view = (key: MeshCoreView, page: string = key) => (visible.includes(key) ? `${base}/${page}` : null);
  const ids = lists.channels.map((c) => c.id);
  const last = lastChannel(source.id);
  const channel = last !== null && ids.includes(last) ? last : ids[0];
  const keys = lists.rooms.map((r) => r.publicKey);
  const lastKey = lastRoom(source.id);
  const room = lastKey !== null && keys.includes(lastKey) ? lastKey : keys[0];
  return (
    <>
      <Group
        title={t('workspace.menu.monitor')}
        pathname={pathname}
        items={[
          { key: 'map', to: tab('map'), label: mapNav(t).label, icon: 'map' },
          { key: 'nodes', to: tab('nodes'), label: t('nodes.title'), icon: 'radioSignal', alsoOn: at('node/*') },
          { key: 'channels', to: channel === undefined ? tab('channels') : view('channels', `channel/${channel}`), label: t('channels.title'), icon: 'channels', unread: lists.unreadChannels.size, alsoOn: at('channels', 'channel/*'), list: channel !== undefined },
          { key: 'rooms', to: room === undefined ? view('rooms') : view('rooms', `room/${encodeURIComponent(room)}`), label: t('meshcore.nav.rooms', 'Rooms'), icon: 'users', unread: lists.unread.unreadRooms.size, alsoOn: at('rooms', 'room/*'), list: room !== undefined },
          { key: 'dms', to: tab('dms'), label: t('workspace.menu.messages'), icon: 'messages', unread: lists.unreadDms.size, alsoOn: at('dm/*') },
          { key: 'dashboard', to: tab('dashboard'), label: t('nav.dashboard'), icon: 'dashboard' },
          { key: 'info', to: view('info'), label: t('nav.info'), icon: 'info' },
          { key: 'packets', to: view('packets'), label: t('nav.packet_monitor'), icon: 'list' },
        ]}
      />
      <Group
        title={t('workspace.menu.configure')}
        pathname={pathname}
        items={[
          { key: 'config', to: view('settings') ?? view('configuration', 'settings'), label: deviceConfigurationNav(t).label, icon: 'configuration', alsoOn: at('settings/*'), list: true },
          { key: 'automation', to: tab('automation'), label: t('nav.automation'), icon: 'bot', alsoOn: at('automations/*') },
          { key: 'notifications', to: view('notifications'), label: t('meshcore.nav.notifications', 'Notifications'), icon: 'notifications' },
          { key: 'security', to: view('security'), label: t('nav.security'), icon: 'security', alsoOn: at('security/*') },
        ]}
      />
      <PublicInstanceNotice />
    </>
  );
}

/** The all-devices pages used most, by name; the rest are under More (the slim menu lists them all). */
const MONITOR = ['map', 'messages', 'telemetry', 'packets', 'dashboard'];

function OverviewItems() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const slim = useContext(SlimContext);
  const { devices } = useOverviewTools();
  const short: Record<string, string> = {
    map: t('workspace.menu.view_map'),
    messages: t('workspace.menu.messages'),
    telemetry: t('workspace.menu.view_telemetry'),
    packets: t('workspace.menu.view_packets'),
  };
  const items = devices.map((tool) => ({
    ...tool,
    label: short[tool.key] ?? tool.label,
    alsoOn: tool.key === 'map' ? ['/', '/overview'] : [`${tool.to}/*`, ...(tool.key === 'reports' ? ['/reports/*'] : [])],
  }));
  const isOn = (i: Item) => [i.to ?? '', ...(i.alsoOn ?? [])].some((p) => p && matchPath(p, pathname));
  const shown = slim ? items : MONITOR.flatMap((key) => items.filter((i) => i.key === key));
  const more = slim ? [] : items.filter((i) => !MONITOR.includes(i.key));
  const open = more.find(isOn);
  return (
    <Group
      title={t('workspace.menu.monitor')}
      pathname={pathname}
      items={shown}
      after={
        more.length > 0 && (
          <RowMenu
            label={t('workspace.menu.more')}
            triggerClassName={`${frame.row} ${styles.moreRow} ${open ? frame.on : ''}`}
            trigger={
              <>
                <UiIcon name={open ? open.icon : 'more'} size={18} />
                <span className={frame.label}>{open ? open.label : t('workspace.menu.more')}</span>
              </>
            }
            items={more.map((i) => ({ key: i.key, label: i.label, icon: i.icon, onSelect: () => void navigate(i.to) }))}
          />
        )
      }
    />
  );
}

/** The devices on the Overview, as the switcher lists them: square, name, type and state, unread. */
function OverviewDevices({ sources }: { sources: WorkspaceSource[] }) {
  const { t } = useTranslation();
  const { authStatus } = useAuth();
  const isAdmin = authStatus?.authenticated === true && authStatus.user?.isAdmin === true;
  const sending = useMqttSendingIds(sources);
  const title = t('workspace.shell.devices');
  return (
    <section className={styles.group}>
      <h2 className={styles.groupTitle}>{title}</h2>
      <ul className={frame.list} aria-label={title}>
        {sources
          .filter((s) => s.status !== 'disabled')
          .map((s) => (
            <li key={s.id}>
              <OverviewDevice source={s} receiveOnly={isReceiveOnly(s, sending)} />
            </li>
          ))}
        {isAdmin && (
          <li>
            <Link to="/server/devices?add=1" className={`${frame.row} ${styles.addDevice}`}>
              <UiIcon name="plus" size={16} />
              <span className={frame.label}>{t('workspace.shell.add_device')}</span>
            </Link>
          </li>
        )}
      </ul>
    </section>
  );
}

function OverviewDevice({ source: s, receiveOnly }: { source: WorkspaceSource; receiveOnly: boolean }) {
  const { t } = useTranslation();
  const to = useDeviceTarget(s);
  const line = deviceLine(t, s, { short: true, receiveOnly });
  const unread = s.unread > 0 ? t('workspace.shell.unread_suffix', { count: s.unread }) : '';
  return (
    <Link to={to} className={`${frame.row} ${styles.device}`} aria-label={`${s.name}, ${line}${unread}`}>
      <span className={styles.square} style={deviceFill(s.colorToken)} aria-hidden="true">{s.abbrev}</span>
      <span className={styles.deviceText}>
        <span className={styles.deviceName}>
          <span className={frame.label} title={s.name}>{s.name}</span>
          {s.unread > 0 && <Badge count={s.unread} />}
        </span>
        <span className={styles.deviceLine}>
          <span className={frame.dot} data-status={s.status} aria-hidden="true" />
          <span className={frame.label}>{line}</span>
        </span>
      </span>
    </Link>
  );
}

function Group({ title, items, pathname, after }: { title: string; items: Item[]; pathname: string; after?: ReactNode }) {
  const { t } = useTranslation();
  const slim = useContext(SlimContext);
  const shown = items.filter((i): i is Item & { to: string } => i.to !== null);
  if (shown.length === 0) return null;
  return (
    <section className={styles.group}>
      {!slim && <h2 className={styles.groupTitle}>{title}</h2>}
      <ul className={frame.list} aria-label={title}>
        {shown.map((i) => {
          const on = [i.to, ...(i.alsoOn ?? [])].some((p) => matchPath(p, pathname));
          const unread = i.unread ?? 0;
          return (
            <li key={i.key}>
              <Link
                to={i.to}
                className={`${slim ? styles.slimRow : frame.row} ${on ? (slim ? styles.slimOn : frame.on) : ''}`}
                aria-current={on ? 'page' : undefined}
                {...(slim && i.list && { 'aria-expanded': on && slim.open, onClick: (e: MouseEvent<HTMLElement>) => slim.onList(e, on) })}
                aria-label={unread > 0 ? t('workspace.shell.device_unread', { name: i.label, count: unread }) : undefined}
              >
                <UiIcon name={i.icon} size={slim ? 20 : 18} />
                <span className={slim ? styles.slimLabel : frame.label}>{i.label}</span>
                {unread > 0 && <Badge count={unread} />}
              </Link>
            </li>
          );
        })}
        {after && <li>{after}</li>}
      </ul>
    </section>
  );
}

export function Badge({ count }: { count: number }) {
  return <span className={styles.badge} aria-hidden="true">{count > 99 ? '99+' : count}</span>;
}

/** The viewer's account (or Login) and, for whoever can open something there, Global Settings. */
export function Account() {
  const { t } = useTranslation();
  const { authStatus } = useAuth();
  const [loginOpen, setLoginOpen] = useState(false);
  const user = authStatus?.authenticated ? authStatus.user : null;
  const { install } = useOverviewTools();
  const { pathname } = useLocation();
  const slim = useContext(SlimContext);
  const settings = globalSettingsNav(t);
  const row = slim ? styles.slimRow : frame.row;
  const label = slim ? styles.slimLabel : frame.label;
  const name = user ? user.displayName || user.username : '';
  const link = (to: string, on: boolean) => ({
    to,
    className: `${row} ${on ? (slim ? styles.slimOn : frame.on) : ''}`,
    'aria-current': on ? ('page' as const) : undefined,
    ...(slim && { 'aria-expanded': on && slim.open, onClick: (e: MouseEvent<HTMLElement>) => slim.onList(e, on) }),
  });
  return (
    <div className={styles.foot}>
      {(user?.isAdmin || install.length > 0) && (
        <Link {...link('/server', !!matchPath('/server/*', pathname) || isInstallToolPath(pathname))}>
          <UiIcon name={settings.icon} size={slim ? 20 : 18} />
          <span className={label}>{settings.label}</span>
        </Link>
      )}
      {user ? (
        <Link {...link('/you', !!matchPath('/you/*', pathname) || !!matchPath('/preferences/*', pathname))} aria-label={`${t('workspace.shell.your_account')}: ${name}`}>
          <span className={styles.avatar} aria-hidden="true">{abbrevOf(name)}</span>
          <span className={label} title={name}>{name}</span>
        </Link>
      ) : (
        <>
          <button type="button" className={`${row} ${slim ? styles.slimButton : frame.groupToggle}`} onClick={() => setLoginOpen(true)}>
            <UiIcon name="user" size={slim ? 20 : 18} />
            <span className={label}>{t('auth.login')}</span>
          </button>
          <SignInDialog open={loginOpen} onClose={() => setLoginOpen(false)} />
        </>
      )}
    </div>
  );
}
