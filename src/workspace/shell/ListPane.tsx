/**
 * The pane beside the labelled main menu on a Meshtastic-family device's
 * Channels and Messages pages, and a MeshCore device's Channels, Rooms and Messages: the
 * same lists the sidebar holds.
 */
import { lazy, Suspense } from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import ChannelList from '../chat/ChannelList';
import DmList from '../chat/DmList';
import { useDeviceTab, type ListKind } from './deviceTabs';
import type { WorkspaceSource } from './useWorkspaceSources';
import styles from './DeviceSidebar.module.css';

const MeshCoreSidebar = lazy(() => import('../meshcore/MeshCoreSidebar.tsx'));

export default function ListPane({ kind, source }: { kind: ListKind; source: WorkspaceSource }) {
  const { t } = useTranslation();
  const tab = useDeviceTab(source);
  if (source.type === 'meshcore') {
    return (
      <aside className={styles.sidebar} aria-label={kind === 'rooms' ? t('meshcore.nav.rooms', 'Rooms') : t(kind === 'dms' ? 'workspace.menu.messages' : 'channels.title')}>
        <div className={styles.body}>
          <Suspense fallback={null}>
            <MeshCoreSidebar key={source.id} source={source} only={kind} />
          </Suspense>
        </div>
      </aside>
    );
  }
  const to = tab(kind);
  if (!to) return null;
  const title = t(kind === 'channels' ? 'channels.title' : 'workspace.menu.messages');
  return (
    <aside className={styles.sidebar} aria-label={title}>
      <div className={styles.head}><h2 className={styles.title}>{title}</h2></div>
      <div className={styles.body}>
        {kind === 'channels' ? (
          <ChannelList sourceId={source.id} sourceType={source.type} />
        ) : (
          <>
            <NavLink to={to} end className={({ isActive }) => `${styles.row} ${isActive ? styles.on : ''}`}>
              <UiIcon name="plus" size={16} />
              <span className={styles.label}>{t('workspace.shell.message_a_node')}</span>
            </NavLink>
            <DmList sourceId={source.id} />
          </>
        )}
      </div>
    </aside>
  );
}
