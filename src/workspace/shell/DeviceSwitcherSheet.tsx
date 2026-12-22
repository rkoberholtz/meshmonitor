/**
 * The phone device switcher (board c-home-e2-switcher): Overview first (note
 * ds3), then the readable devices in Server › Devices order with their state
 * and unread (disabled ones drop out, note ds6), then Add device for admins.
 * On desktop the rail is the switcher, or the labelled menu's button, which
 * opens this at its own (left) side.
 */
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import { UiIcon } from '../../components/icons';
import Sheet, { type SheetProps } from '../patterns/Sheet';
import TwoLineRow from '../patterns/TwoLineRow';
import { deviceLine, isReceiveOnly } from './deviceTabs';
import { useDeviceTarget } from './useDeviceTarget';
import { useMqttSendingIds } from './useMqttSendingIds';
import type { WorkspaceSource } from './useWorkspaceSources';
import styles from './DeviceSwitcherSheet.module.css';
import { deviceFill } from '../patterns/deviceFill';

interface DeviceSwitcherSheetProps {
  open: boolean;
  onClose(): void;
  sources: WorkspaceSource[];
  openId: string | null;
  /** Null leaves Overview out: the labelled menu and the phone's More page list it themselves. */
  overviewActive: boolean | null;
  side?: SheetProps['side'];
}

export default function DeviceSwitcherSheet({ open, onClose, sources, openId, overviewActive, side }: DeviceSwitcherSheetProps) {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onClose={onClose} side={side} title={t('workspace.shell.devices')}>
      {overviewActive !== null && <TwoLineRow
        to="/overview"
        onClick={onClose}
        active={overviewActive}
        leading={<span className={`${styles.square} ${styles.plain}`}><UiIcon name="dashboard" size={22} /></span>}
        title={t('workspace.shell.overview')}
        subtitle={t('workspace.switcher.overview_subtitle')}
        trailing={<UiIcon name="chevronRight" size={18} />}
      />}
      {overviewActive !== null && <h3 className={styles.label}>{t('workspace.shell.devices')}</h3>}
      <DeviceRows sources={sources} openId={openId} onSelect={onClose} />
    </Sheet>
  );
}

interface DeviceRowsProps {
  sources: WorkspaceSource[];
  /** The open device, which gets a check instead of its unread count. */
  openId: string | null;
  onSelect?: () => void;
}

/** The readable devices with their state and unread, then Add device for admins: the switcher's rows, also the phone Overview's. */
export function DeviceRows({ sources, openId, onSelect }: DeviceRowsProps) {
  const { t } = useTranslation();
  const { authStatus } = useAuth();
  const isAdmin = authStatus?.authenticated === true && authStatus.user?.isAdmin === true;
  const sending = useMqttSendingIds(sources);
  const current = sources.find((o) => o.id === openId);
  return (
    <div className={styles.devices}>
      {sources
        .filter((s) => s.status !== 'disabled')
        .map((s) => (
          <DeviceRow key={s.id} source={s} current={current} receiveOnly={isReceiveOnly(s, sending)} onSelect={onSelect} />
        ))}
      {isAdmin && (
        <TwoLineRow
          to="/server/devices?add=1"
          onClick={onSelect}
          leading={<span className={`${styles.square} ${styles.plain}`}><UiIcon name="plus" size={22} /></span>}
          title={<span className={styles.add}>{t('workspace.shell.add_device')}</span>}
        />
      )}
    </div>
  );
}

function DeviceRow({ source: s, current: open, receiveOnly, onSelect }: { source: WorkspaceSource; current?: WorkspaceSource; receiveOnly: boolean; onSelect?: () => void }) {
  const { t } = useTranslation();
  const to = useDeviceTarget(s, open);
  const current = s.id === open?.id;
  const line = deviceLine(t, s);
  // The suffix string carries its own leading ", ".
  const unreadText = !current && s.unread > 0 ? t('workspace.shell.unread_suffix', { count: s.unread }) : '';
  return (
    <TwoLineRow
      aria-label={[s.name, receiveOnly && t('workspace.switcher.receive_only'), line].filter(Boolean).join(', ') + unreadText}
      data-unread={unreadText ? '' : undefined}
      to={to}
      onClick={onSelect}
      active={current}
      leading={
        <span className={styles.square} style={deviceFill(s.colorToken)} aria-hidden="true">
          {s.abbrev}
        </span>
      }
      title={
        <>
          <span className={styles.name}>{s.name}</span>
          {receiveOnly && <span className={styles.chip}>{t('workspace.switcher.receive_only')}</span>}
        </>
      }
      subtitle={
        <>
          <span className={styles.dot} data-status={s.status} aria-hidden="true" />
          <span>{line}</span>
          {unreadText && <span className={styles.srOnly}>{unreadText}</span>}
        </>
      }
      trailing={
        current ? (
          <span className={styles.check}>
            <UiIcon name="check" size={20} />
          </span>
        ) : (
          s.unread > 0 && (
            <span className={styles.badge} aria-hidden="true">
              {s.unread > 99 ? '99+' : s.unread}
            </span>
          )
        )
      }
    />
  );
}
