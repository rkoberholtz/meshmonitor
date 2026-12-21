/**
 * The pane beside the labelled main menu on a Meshtastic-family device's
 * Channels and Messages pages, and a MeshCore device's Channels, Rooms and Messages: the
 * same lists the sidebar holds. Shown when the viewer keeps lists in a column
 * (useListPlacement), or for one visit from "All conversations…"; `onFold`
 * puts the list back in the menu.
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

export default function ListPane({ kind, source, onFold }: { kind: ListKind; source: WorkspaceSource; onFold?: () => void }) {
  const { t } = useTranslation();
  const tab = useDeviceTab(source);
  const fold = onFold && (
    <button type="button" className={styles.fold} onClick={onFold} aria-label={t('workspace.menu.fold_list')} title={t('workspace.menu.fold_list')}>
      <UiIcon name="panelLeftClose" size={18} />
    </button>
  );
  if (source.type === 'meshcore') {
    return (
      <aside className={styles.sidebar} aria-label={kind === 'rooms' ? t('meshcore.nav.rooms', 'Rooms') : t(kind === 'dms' ? 'workspace.menu.messages' : 'channels.title')}>
        <div className={styles.body}>
          <Suspense fallback={null}>
            <MeshCoreSidebar key={source.id} source={source} only={kind} fold={fold} />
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
      <div className={styles.head}><h2 className={styles.title}>{title}</h2>{fold}</div>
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
