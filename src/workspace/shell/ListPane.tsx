/**
 * The pane beside the labelled main menu on a Meshtastic-family device's
 * Channels and Messages pages: the same lists the sidebar holds.
 */
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import ChannelList from '../chat/ChannelList';
import DmList from '../chat/DmList';
import { useDeviceTab, type ListKind } from './deviceTabs';
import type { WorkspaceSource } from './useWorkspaceSources';
import styles from './DeviceSidebar.module.css';

export default function ListPane({ kind, source }: { kind: ListKind; source: WorkspaceSource }) {
  const { t } = useTranslation();
  const tab = useDeviceTab(source);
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
