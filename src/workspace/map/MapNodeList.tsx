/**
 * "On the map · N" (board Main): the nodes the map draws, in the Nodes sort
 * order, each opening its peek. It stands beside the map, under its own search
 * and filters, and hides like today's node list (the same UI setting), and leads to Nodes for the full table. The
 * phone map shows the same rows (`MapNodeRows`) in a sheet.
 */
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import { MapFilters } from './MapToolbar';
import { useSettings } from '../../contexts/SettingsContext';
import { useUI } from '../../contexts/UIContext';
import type { DeviceInfo } from '../../types/device';
import { avatarToken } from '../chat/channelLabel';
import { formatRelativeTime } from '../../utils/datetime';
import { usePublicInstanceView } from '../../hooks/usePublicInstanceView';
import { getDeviceRoleName } from '../../utils/deviceRole';
import styles from './DeviceMap.module.css';
import { deviceFill } from '../patterns/deviceFill';

export interface MapNodeListProps {
  sourceId: string;
  nodes: DeviceInfo[];
  selectedId: string | null;
  hopsOf(node: DeviceInfo): number;
  onPick(node: DeviceInfo): void;
}

/** Brings the hidden list back. */
export function MapListButton() {
  const { t } = useTranslation();
  const { setIsNodeListCollapsed } = useUI();
  return (
    <button type="button" className={styles.listOpen} onClick={() => setIsNodeListCollapsed(false)} aria-label={t('workspace.map.list_show')}>
      <UiIcon name="list" size={18} />
      <span>{t('workspace.map.on_the_map')}</span>
    </button>
  );
}

export default function MapNodeList({ sourceId, nodes, selectedId, hopsOf, onPick }: MapNodeListProps) {
  const { t } = useTranslation();
  const { setIsNodeListCollapsed } = useUI();
  const title = t('workspace.map.on_the_map');

  return (
    <section className={styles.list} aria-labelledby="map-list-title">
      <div className={styles.listHead}>
        <h2 id="map-list-title" className={styles.listTitle}>
          {title} <span className={styles.count}>· {nodes.length}</span>
        </h2>
        <button type="button" className={styles.iconButton} onClick={() => setIsNodeListCollapsed(true)} aria-label={t('workspace.map.list_hide')}>
          <UiIcon name="back" size={18} />
        </button>
      </div>
      <div className={styles.listFilters}>
        <MapFilters />
      </div>
      <MapNodeRows sourceId={sourceId} nodes={nodes} selectedId={selectedId} hopsOf={hopsOf} onPick={onPick} />
    </section>
  );
}

/** The rows and "Open in Nodes": beside the desktop map, and in the phone map's list sheet. */
export function MapNodeRows({ sourceId, nodes, selectedId, hopsOf, onPick }: MapNodeListProps) {
  const { t } = useTranslation();
  const { coarseTime } = usePublicInstanceView();
  const { timeFormat, dateFormat } = useSettings();
  const title = t('workspace.map.on_the_map');
  return (
    <>
      <ul className={styles.rows} aria-label={title}>
        {nodes.map((node) => {
          const hops = hopsOf(node);
          const role = node.user?.role != null && String(node.user.role) !== '0' ? getDeviceRoleName(node.user.role) : null;
          const battery = node.deviceMetrics?.batteryLevel;
          const line = [
            role,
            hops >= 999 ? null : hops === 0 ? t('workspace.chat.direct') : t('workspace.chat.hops', { count: hops }),
            // The signal last: it is the one to lose when a narrow list cuts the line.
            battery != null ? (battery === 101 ? t('nodes.plugged_in') : `${battery}%`) : null,
            node.snr != null ? `${node.snr.toFixed(1)} dB` : null,
          ].filter(Boolean).join(' · ');
          return (
            <li key={node.nodeNum}>
              <button type="button" className={styles.row} aria-current={selectedId === node.user?.id || undefined} onClick={() => onPick(node)}>
                <span className={styles.avatar} style={deviceFill(avatarToken(`!${node.nodeNum.toString(16)}`))} aria-hidden="true">
                  {node.user?.shortName?.trim() || String(node.nodeNum).slice(-4)}
                </span>
                <span className={styles.rowText}>
                  <span className={`${styles.rowName} ${styles.ellipsis}`}>{node.user?.longName || node.user?.shortName || `!${node.nodeNum.toString(16)}`}</span>
                  {line && <span className={`${styles.rowLine} ${styles.ellipsis}`}>{line}</span>}
                  {node.lastHeard ? <span className={styles.time}>{formatRelativeTime(node.lastHeard * 1000, timeFormat, dateFormat, false, { coarseHour: coarseTime })}</span> : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <Link className={styles.listFoot} to={`/source/${encodeURIComponent(sourceId)}/nodes`}>
        {t('workspace.map.open_in_nodes')}
        <UiIcon name="chevronRight" size={16} />
      </Link>
    </>
  );
}
