/**
 * The labelled main menu (`workspace.navigation` = `menu`), in the device
 * rail's place from 1024 px: the open device and a switcher, message search,
 * every page of that device by name in groups, then the account. Channels and
 * Messages open their list in a pane beside it (ListPane).
 *
 * Without an open device it lists the all-devices pages. MeshCore, Reticulum
 * and region-feed devices bring their own list (tools, channels, contacts),
 * the same one the sidebar shows.
 */
import { lazy, Suspense, useState } from 'react';
import { Link, NavLink, matchPath, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import { UiIcon, type UiIconName } from '../../components/icons';
import { deviceConfigurationNav, globalSettingsNav, mapNav } from '../../components/nav/sourceNavEntries';
import PublicInstanceNotice from '../../components/PublicInstanceNotice';
import { isMeshCoreMqttFedSourceType } from '../../utils/meshcoreSourceTypes';
import { SignInDialog } from '../auth/SignInCard';
import { deviceFill } from '../patterns/deviceFill';
import { useOverviewTools } from '../overview/overviewTools';
import { isMac } from '../settings/kit/useFieldRegistry';
import { useDeviceTools } from '../tools/deviceTools';
import DeviceSwitcherSheet from './DeviceSwitcherSheet';
import { DeviceTools } from './DeviceSidebar';
import { isMeshtasticFamily, overviewStatus, useDeviceTab } from './deviceTabs';
import { useOpenDeviceUnread } from './shellUnread';
import { abbrevOf, type WorkspaceSource } from './useWorkspaceSources';
import frame from './DeviceSidebar.module.css';
import styles from './MainMenu.module.css';

const MeshCoreSidebar = lazy(() => import('../meshcore/MeshCoreSidebar.tsx'));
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
}

interface MainMenuProps {
  sources: WorkspaceSource[];
  /** The device the menu is for: the open one, or the last one on Server and You pages. */
  source: WorkspaceSource | null;
  openId: string | null;
  onSearch: (() => void) | null;
}

const sum = (counts: Record<string, number> | undefined) => Object.values(counts ?? {}).reduce((a, n) => a + n, 0);

export default function MainMenu({ sources, source, openId, onSearch }: MainMenuProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { install } = useOverviewTools();
  const [switching, setSwitching] = useState(false);
  const [mac] = useState(isMac);
  const name = source?.name ?? t('workspace.shell.overview');
  // Unread on the devices you are not looking at; the open one's is on its own rows.
  const elsewhere = sources.filter((s) => s.status !== 'disabled' && s.id !== source?.id).reduce((a, s) => a + s.unread, 0);

  return (
    <nav className={styles.menu} aria-label={t('workspace.menu.label')}>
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
          <span className={`${styles.square} ${styles.plain}`} aria-hidden="true"><UiIcon name="dashboard" size={18} /></span>
        )}
        <span className={styles.switcherName} title={name}>{name}</span>
        {elsewhere > 0 && <Badge count={elsewhere} />}
        <UiIcon name="chevronDown" size={18} />
      </button>
      <DeviceSwitcherSheet open={switching} onClose={() => setSwitching(false)} sources={sources} openId={openId} overviewActive={!source} />
      {source ? <div className={styles.status}><DeviceTools source={source} /></div> : <p className={styles.summary}>{overviewStatus(t, sources)}</p>}

      <div className={styles.body}>
        {onSearch && (
          <button type="button" className={frame.search} onClick={onSearch}>
            <UiIcon name="search" size={16} />
            <span className={frame.label}>{t('search.title')}</span>
            <kbd className={frame.kbd}>{t(mac ? 'workspace.search.shortcut_mac' : 'workspace.search.shortcut_other')}</kbd>
          </button>
        )}
        {source ? <DeviceItems key={source.id} source={source} /> : <OverviewItems />}
        <Group
          title={t('workspace.overview.this_meshmonitor')}
          items={install.map((tool) => ({ ...tool, alsoOn: [`${tool.to}/*`, `${tool.to.replace('/overview', '')}/*`] }))}
          pathname={pathname}
        />
      </div>
      <Account />
    </nav>
  );
}

function DeviceItems({ source }: { source: WorkspaceSource }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const tab = useDeviceTab(source);
  const tools = useDeviceTools(source.id, source.type);
  const { data: unread } = useOpenDeviceUnread(source.id);

  if (!isMeshtasticFamily(source.type)) {
    const Own = source.type === 'meshcore' ? MeshCoreSidebar : isMeshCoreMqttFedSourceType(source.type) ? RegionFeedSidebar : ReticulumSidebar;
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
          { key: 'channels', to: tab('channels'), label: t('channels.title'), icon: 'channels', unread: sum(unread?.channels), alsoOn: [at('channel/*')] },
          { key: 'dms', to: tab('dms'), label: t('workspace.menu.messages'), icon: 'messages', unread: sum(unread?.directMessages), alsoOn: [at('dm/*')] },
          { key: 'dashboard', to: tab('dashboard'), label: t('nav.dashboard'), icon: 'dashboard' },
          ...toolItems.filter((i) => i.key !== 'security'),
        ]}
      />
      <Group
        title={t('workspace.menu.configure')}
        pathname={pathname}
        items={[
          { key: 'config', to: tab('config'), label: deviceConfigurationNav(t).label, icon: 'configuration', alsoOn: [at('settings/*')] },
          { key: 'automation', to: tab('automation'), label: t('nav.automation'), icon: 'bot', alsoOn: [at('automation/*')] },
          ...toolItems.filter((i) => i.key === 'security'),
        ]}
      />
      <PublicInstanceNotice />
    </>
  );
}

function OverviewItems() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { devices } = useOverviewTools();
  return (
    <Group
      title={t('workspace.menu.all_devices')}
      pathname={pathname}
      items={devices.map((tool) => ({
        ...tool,
        alsoOn: tool.key === 'map' ? ['/', '/overview'] : [`${tool.to}/*`, ...(tool.key === 'reports' ? ['/reports/*'] : [])],
      }))}
    />
  );
}

function Group({ title, items, pathname }: { title: string; items: Item[]; pathname: string }) {
  const { t } = useTranslation();
  const shown = items.filter((i): i is Item & { to: string } => i.to !== null);
  if (shown.length === 0) return null;
  return (
    <section className={styles.group}>
      <h2 className={styles.groupTitle}>{title}</h2>
      <ul className={frame.list} aria-label={title}>
        {shown.map((i) => {
          const on = [i.to, ...(i.alsoOn ?? [])].some((p) => matchPath(p, pathname));
          const unread = i.unread ?? 0;
          return (
            <li key={i.key}>
              <Link
                to={i.to}
                className={`${frame.row} ${on ? frame.on : ''}`}
                aria-current={on ? 'page' : undefined}
                aria-label={unread > 0 ? t('workspace.shell.device_unread', { name: i.label, count: unread }) : undefined}
              >
                <UiIcon name={i.icon} size={18} />
                <span className={frame.label}>{i.label}</span>
                {unread > 0 && <Badge count={unread} />}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Badge({ count }: { count: number }) {
  return <span className={styles.badge} aria-hidden="true">{count > 99 ? '99+' : count}</span>;
}

/** The viewer's account (or Login) and, for admins, Global Settings. */
export function Account() {
  const { t } = useTranslation();
  const { authStatus } = useAuth();
  const [loginOpen, setLoginOpen] = useState(false);
  const user = authStatus?.authenticated ? authStatus.user : null;
  const settings = globalSettingsNav(t);
  const rowClass = ({ isActive }: { isActive: boolean }) => `${frame.row} ${isActive ? frame.on : ''}`;
  if (!user) {
    return (
      <div className={styles.foot}>
        <button type="button" className={`${frame.row} ${frame.groupToggle}`} onClick={() => setLoginOpen(true)}>
          <UiIcon name="user" size={18} />
          <span className={frame.label}>{t('auth.login')}</span>
        </button>
        <SignInDialog open={loginOpen} onClose={() => setLoginOpen(false)} />
      </div>
    );
  }
  const name = user.displayName || user.username;
  return (
    <div className={styles.foot}>
      {user.isAdmin && (
        <NavLink to="/server" className={rowClass}>
          <UiIcon name={settings.icon} size={18} />
          <span className={frame.label}>{settings.label}</span>
        </NavLink>
      )}
      <NavLink to="/you" className={rowClass} aria-label={`${t('workspace.shell.your_account')}: ${name}`}>
        <span className={styles.avatar} aria-hidden="true">{abbrevOf(name)}</span>
        <span className={frame.label} title={name}>{name}</span>
      </NavLink>
    </div>
  );
}
