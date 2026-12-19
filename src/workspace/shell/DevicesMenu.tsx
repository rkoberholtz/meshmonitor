/**
 * The left column on the all-devices pages with the labelled menu
 * (`workspace.navigation` = `menu`): a card for all devices together, then one
 * per device with its state, node count and unread. The pages themselves are
 * along the top (OverviewBar).
 *
 * Counts come from status replies the shell and Classic's Dashboard already
 * poll; nothing here sends on the mesh.
 */
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import { UiIcon } from '../../components/icons';
import { useUnifiedStatus } from '../../hooks/useDashboardData';
import { isReceiveOnly, statusLabel } from './deviceTabs';
import { Account, Badge } from './MainMenu';
import { useMqttSendingIds } from './useMqttSendingIds';
import type { WorkspaceSource } from './useWorkspaceSources';
import frame from './DeviceSidebar.module.css';
import menu from './MainMenu.module.css';
import styles from './DevicesMenu.module.css';

export default function DevicesMenu({ sources }: { sources: WorkspaceSource[] }) {
  const { t } = useTranslation();
  const { authStatus } = useAuth();
  const isAdmin = authStatus?.authenticated === true && authStatus.user?.isAdmin === true;
  const sending = useMqttSendingIds(sources);
  const unified = useUnifiedStatus();
  const enabled = sources.filter((s) => s.status !== 'disabled');
  const connected = enabled.filter((s) => s.status === 'connected').length;

  const nodes = (active: number | undefined, total: number | undefined) =>
    active !== undefined && total !== undefined
      ? t('workspace.menu.nodes_active', { active, total })
      : active !== undefined
        ? t('workspace.shell.online_count', { count: active })
        : null;

  return (
    <nav className={menu.menu} aria-label={t('workspace.shell.devices')}>
      <div className={styles.head}>
        <h2 className={styles.title}>{t('workspace.shell.devices')}</h2>
        {isAdmin && (
          <>
            <Link to="/server/devices?add=1" className={styles.add}>
              <UiIcon name="plus" size={16} />
              {t('workspace.shell.add_device')}
            </Link>
            <Link to="/server/devices" className={frame.gear} aria-label={t('workspace.menu.manage_devices')} title={t('workspace.menu.manage_devices')}>
              <UiIcon name="edit" size={18} />
            </Link>
          </>
        )}
      </div>
      <ul className={styles.cards}>
        <li>
          <Card
            to="/overview"
            current
            name={t('workspace.overview.all_devices')}
            status={connected === enabled.length ? 'connected' : connected > 0 ? 'connecting' : 'offline'}
            state={t('workspace.menu.connected_of', { connected, total: enabled.length })}
            nodes={nodes(unified?.activeNodeCount, unified?.nodeCount)}
          />
        </li>
        {enabled.map((s) => (
          <li key={s.id}>
            <Card
              to={`/source/${encodeURIComponent(s.id)}`}
              name={s.name}
              status={s.status}
              state={[statusLabel(t, s.status), isReceiveOnly(s, sending) && t('workspace.switcher.receive_only')].filter(Boolean).join(' · ')}
              nodes={nodes(s.live?.activeNodeCount, s.live?.nodeCount)}
              unread={s.unread}
            />
          </li>
        ))}
      </ul>
      <Account />
    </nav>
  );
}

interface CardProps {
  to: string;
  name: string;
  status: WorkspaceSource['status'];
  state: string;
  nodes: ReactNode;
  unread?: number;
  current?: boolean;
}

function Card({ to, name, status, state, nodes, unread = 0, current }: CardProps) {
  const { t } = useTranslation();
  return (
    <Link to={to} className={styles.card} aria-current={current ? 'true' : undefined}>
      <span className={styles.text}>
        <span className={styles.name} title={name}>{name}</span>
        <span className={styles.line}>
          <span className={frame.dot} data-status={status} aria-hidden="true" />
          {state}
        </span>
        {nodes && <span className={styles.line}>{nodes}</span>}
      </span>
      {unread > 0 && (
        <>
          <span className={styles.srOnly}>{t('workspace.shell.unread_suffix', { count: unread })}</span>
          <Badge count={unread} />
        </>
      )}
      <UiIcon name="chevronRight" size={18} />
    </Link>
  );
}
