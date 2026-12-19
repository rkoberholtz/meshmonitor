/**
 * More (`/you/more`), the last of the phone's page tabs (PageTabBar): every
 * page that has no tab of its own, by name, in the labelled menu's groups. The
 * device's pages come first, then the all-devices ones, then the account.
 * Switch device is in the head. Wider screens have the menu, so they go to You.
 */
import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import { UiIcon, type UiIconName } from '../../components/icons';
import { deviceConfigurationNav, globalSettingsNav } from '../../components/nav/sourceNavEntries';
import type { ResourceType } from '../../types/permission';
import { useActivity } from '../activity/useActivity';
import { SignInDialog } from '../auth/SignInCard';
import { useOverviewTools } from '../overview/overviewTools';
import TwoLineRow from '../patterns/TwoLineRow';
import { useDeviceTools } from '../tools/deviceTools';
import { canOpenActivity, familyOf, isMeshtasticFamily, overviewStatus, statusLabel, useDeviceTab } from './deviceTabs';
import { useShellDevices } from './shellDevices';
import { useIsPhone } from './useIsPhone';
import type { WorkspaceSource } from './useWorkspaceSources';
import styles from './MorePage.module.css';

interface Row {
  key: string;
  to?: string | null;
  onClick?: () => void;
  label: string;
  icon: UiIconName;
  badge?: number;
}

export default function MorePage() {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const { sources, home, openSwitcher, openSearch, openSettingsSearch } = useShellDevices();
  const { devices, install } = useOverviewTools();
  const { authStatus } = useAuth();
  const [loginOpen, setLoginOpen] = useState(false);
  if (!isPhone) return <Navigate replace to="/you" />;

  const device = home ?? sources.find((s) => s.status !== 'disabled') ?? null;
  const elsewhere = sources.filter((s) => s.status !== 'disabled' && s.id !== device?.id).reduce((a, s) => a + s.unread, 0);
  const user = authStatus?.authenticated ? authStatus.user : null;
  const settings = globalSettingsNav(t);

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div className={styles.titles}>
          <h1 className={styles.title}>{t('workspace.tabs.more')}</h1>
          <p className={styles.status}>
            {device && <span className={styles.dot} data-status={device.status} aria-hidden="true" />}
            <span>{device ? `${device.name} · ${statusLabel(t, device.status)}` : overviewStatus(t, sources)}</span>
          </p>
        </div>
        {sources.length > 0 && (
          <button type="button" className={styles.switch} aria-haspopup="dialog" onClick={openSwitcher}>
            {t('workspace.more.switch_device')}
            {elsewhere > 0 && <Badge count={elsewhere} label={t('workspace.shell.unread_suffix', { count: elsewhere })} />}
          </button>
        )}
      </header>
      {openSearch && (
        <button type="button" className={styles.search} onClick={openSearch}>
          <UiIcon name="search" size={18} />
          <span>{t('search.title')}</span>
        </button>
      )}
      {device && <DeviceGroups key={device.id} device={device} />}
      <Group title={t('workspace.menu.all_devices')} rows={devices} />
      <Group title={t('workspace.overview.this_meshmonitor')} rows={install} />
      <Group
        title={t('workspace.you.account')}
        rows={[
          ...(user
            ? [
                { key: 'you', to: '/you', icon: 'user' as const, label: t('workspace.shell.your_account') },
                ...(user.isAdmin ? [{ key: 'server', to: '/server', icon: settings.icon, label: settings.label }] : []),
              ]
            : [{ key: 'login', onClick: () => setLoginOpen(true), icon: 'user' as const, label: t('auth.login') }]),
          { key: 'settings-search', onClick: openSettingsSearch && (() => openSettingsSearch()), icon: 'search', label: t('workspace.more.find_setting') },
        ]}
      />
      <SignInDialog open={loginOpen} onClose={() => setLoginOpen(false)} />
    </div>
  );
}

function DeviceGroups({ device }: { device: WorkspaceSource }) {
  const { t } = useTranslation();
  const { authStatus, hasPermission } = useAuth();
  const tab = useDeviceTab(device);
  const tools = useDeviceTools(device.id, device.type);
  const signedIn = authStatus?.authenticated === true;
  const can = (resource: ResourceType) => hasPermission(resource, 'read', { sourceId: device.id });
  const hasActivity = signedIn && canOpenActivity(hasPermission, device);
  const { unseenCount } = useActivity(device.id, { enabled: hasActivity });
  const base = `/source/${encodeURIComponent(device.id)}`;
  const meshtastic = isMeshtasticFamily(device.type);
  // Pages TOOL_TABS has no entry for, under the gates of these types' own lists.
  const meshcore = device.type === 'meshcore';
  const reticulum = familyOf(device.type) === 'reticulum';
  const nodes = reticulum ? t('reticulum.nav.destinations', 'Destinations') : t('nodes.title');
  return (
    <>
      <Group
        title={t('workspace.menu.monitor')}
        rows={[
          { key: 'home', to: base, label: t('workspace.more.device_home'), icon: 'home' },
          { key: 'nodes', to: tab('nodes'), label: nodes, icon: 'radioSignal' },
          { key: 'activity', to: hasActivity ? `${base}/activity` : null, label: t('workspace.tabs.activity'), icon: 'notifications', badge: unseenCount },
          ...(reticulum ? [{ key: 'dashboard', to: can('dashboard') ? `${base}/dashboard` : null, label: t('nav.dashboard'), icon: 'dashboard' as const }] : []),
          ...(meshtastic ? tools.filter((i) => i.key !== 'security') : [{ key: 'info', to: tab('tools'), label: t('nav.info'), icon: 'info' as const }]),
          ...(meshcore ? [{ key: 'packets', to: can('packetmonitor') ? `${base}/packets` : null, label: t('nav.packet_monitor'), icon: 'list' as const }] : []),
        ]}
      />
      <Group
        title={t('workspace.menu.configure')}
        rows={[
          { key: 'config', to: tab('config'), label: deviceConfigurationNav(t).label, icon: 'configuration' },
          { key: 'automation', to: tab('automation'), label: t('nav.automation'), icon: 'bot' },
          ...tools.filter((i) => i.key === 'security'),
          ...(meshcore
            ? [
                { key: 'notifications', to: signedIn ? `${base}/notifications` : null, label: t('nav.notifications'), icon: 'notifications' as const },
                { key: 'security', to: can('security') ? `${base}/security` : null, label: t('nav.security'), icon: 'security' as const },
              ]
            : []),
        ]}
      />
    </>
  );
}

function Group({ title, rows }: { title: string; rows: Row[] }) {
  const shown = rows.filter((r) => r.to || r.onClick);
  if (shown.length === 0) return null;
  return (
    <section aria-label={title}>
      <h2 className={styles.groupTitle}>{title}</h2>
      <div className={styles.card}>
        {shown.map((r) => (
          <TwoLineRow
            key={r.key}
            to={r.to ?? undefined}
            onClick={r.onClick}
            leading={<UiIcon name={r.icon} size={20} />}
            title={r.label}
            trailing={
              <>
                {!!r.badge && <Badge count={r.badge} />}
                <UiIcon name="chevronRight" size={18} />
              </>
            }
          />
        ))}
      </div>
    </section>
  );
}

function Badge({ count, label }: { count: number; label?: string }) {
  return (
    <>
      <span className={styles.badge} aria-hidden={label ? true : undefined}>{count > 99 ? '99+' : count}</span>
      {label && <span className={styles.srOnly}>{label}</span>}
    </>
  );
}
