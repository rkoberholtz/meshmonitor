/**
 * The phone tabs of the labelled menu (`workspace.navigation` = `menu`): Map,
 * Channels, Messages and Dashboard of one device, then More for the rest
 * (MorePage). The device is the open one, else the last one opened, else the
 * first enabled one; with no device the tabs are the all-devices pages.
 *
 * A tab the device type lacks, or the viewer may not open, is left out, so
 * every tab shown leads somewhere. More is lit on any page no other tab owns.
 * Badges: unread channel messages, unread DMs, and on More the unseen Activity.
 */
import { Link, matchPath, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UiIcon, type UiIconName } from '../../components/icons';
import { mapNav } from '../../components/nav/sourceNavEntries';
import { useAuth } from '../../contexts/AuthContext';
import { useUnreadCounts } from '../../hooks/useUnreadCounts';
import { appBasename } from '../../init';
import type { ResourceType } from '../../types/permission';
import { useActivity } from '../activity/useActivity';
import { canOpenActivity, isMeshtasticFamily, useDeviceTab } from './deviceTabs';
import { lastChannel } from './lastChannel';
import { useShowMqttMessages } from './shellUnread';
import type { WorkspaceSource } from './useWorkspaceSources';
import styles from './TabBar.module.css';

/** The More page, under You so that it needs no device. */
export const MORE_PATH = '/you/more';

interface PageTab {
  key: string;
  to: string | null;
  label: string;
  icon: UiIconName;
  badge?: number;
  /** The pages this tab is the current place on. */
  on: string[];
}

const sum = (counts: Record<string, number> | undefined) => Object.values(counts ?? {}).reduce((a, n) => a + n, 0);

/** Where Channels leads: the channel last open, else the first one the viewer reads; other types list theirs on the device's Home. */
function useChannelsPath(device: WorkspaceSource | null, tab: string | null): string | null {
  const { hasPermission } = useAuth();
  if (!device || !tab) return null;
  const base = `/source/${encodeURIComponent(device.id)}`;
  if (!isMeshtasticFamily(device.type)) return base;
  const first = Array.from({ length: 8 }, (_, i) => i).find((i) => hasPermission(`channel_${i}` as ResourceType, 'read', { sourceId: device.id }));
  const channel = lastChannel(device.id) ?? first;
  return channel === undefined ? tab : `${base}/channel/${channel}`;
}

export default function PageTabBar({ device }: { device: WorkspaceSource | null }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { authStatus, hasPermission } = useAuth();
  const tab = useDeviceTab(device);
  const channels = useChannelsPath(device, tab('channels'));
  const signedIn = authStatus?.authenticated === true;
  // The shell polls this only for the open device; the tabs keep their device's count on More and the all-devices pages too.
  const excludeMqtt = !useShowMqttMessages(device?.id);
  const { data: unread } = useUnreadCounts({ baseUrl: appBasename, sourceId: device?.id, excludeMqtt, enabled: signedIn && channels !== null });
  const hasActivity = signedIn && !!device && canOpenActivity(hasPermission, device);
  const { unseenCount } = useActivity(device?.id, { enabled: hasActivity });

  const base = device && `/source/${encodeURIComponent(device.id)}`;
  const at = (...pages: string[]) => pages.map((page) => (page ? `${base}/${page}` : base!));
  const homeIsChannels = !!device && channels === base;
  const tabs: PageTab[] = device
    ? [
        { key: 'map', to: tab('map'), label: mapNav(t).label, icon: 'map', on: tab('map') === base ? at('') : at('map') },
        { key: 'channels', to: channels, label: t('channels.title'), icon: 'channels', badge: sum(unread?.channels), on: at('channels', 'channel/*', ...(homeIsChannels ? [''] : [])) },
        { key: 'dms', to: tab('dms'), label: t('workspace.menu.messages'), icon: 'messages', badge: device.dmUnread, on: at('dms', 'dm/*') },
        { key: 'dashboard', to: tab('dashboard'), label: t('nav.dashboard'), icon: 'dashboard', on: at('dashboard', 'telemetry') },
      ]
    : [
        { key: 'map', to: '/overview/map', label: mapNav(t).label, icon: 'map', on: ['/', '/overview', '/overview/map'] },
        { key: 'dms', to: '/overview/messages', label: t('workspace.menu.messages'), icon: 'messages', on: ['/overview/messages/*'] },
        { key: 'dashboard', to: '/overview/dashboard', label: t('nav.dashboard'), icon: 'dashboard', on: ['/overview/dashboard'] },
      ];
  const shown = tabs.filter((i): i is PageTab & { to: string } => i.to !== null);
  const current = shown.find((i) => i.on.some((p) => matchPath(p, pathname)))?.key ?? 'more';

  return (
    <nav className={styles.bar} aria-label={t('workspace.tabs.label')}>
      {[...shown, { key: 'more', to: MORE_PATH, label: t('workspace.tabs.more'), icon: 'menu' as const, badge: unseenCount }].map(({ key, to, label, icon, badge }) => (
        <Link
          key={key}
          to={to}
          className={`${styles.tab} ${key === current ? styles.on : ''}`}
          aria-current={key === current ? 'page' : undefined}
          aria-label={badge ? t('workspace.shell.device_unread', { name: label, count: badge }) : undefined}
        >
          <span className={styles.icon}>
            <UiIcon name={icon} size={22} />
            {!!badge && <span className={styles.badge} aria-hidden="true">{badge > 99 ? '99+' : badge}</span>}
          </span>
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
