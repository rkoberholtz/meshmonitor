/**
 * Global Settings › Storage & cleanup: how long each kind of data is kept, and
 * the database maintenance that clears it.
 *
 * - Telemetry (#6829) and RF receptions (the Coverage Report) are cleared by
 *   their own hourly jobs; both saved as you go. The server keeps the keys for
 *   admins, so a settings writer sees them view only.
 * - Messages, traceroutes, route segments, neighbor info, the audit log and
 *   MeshCore CLI history (7–365 days) are cleared by database maintenance.
 *   Admins only, as today's Maintenance section (#6647).
 * - Database maintenance: size and last run, read once on open and after Run
 *   now (no poll, Ruling N); Run now as today (no confirm today); automatic
 *   maintenance and its time saved through `POST /api/settings`. The scheduler
 *   reads them each minute and keeps its last run in the database, so a save
 *   never re-arms it.
 *
 * Mesh impact: none. This is the MeshMonitor server and its database.
 */
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import { useToast } from '../../components/ToastContainer';
import apiService from '../../services/api';
import { logger } from '../../utils/logger';
import StateView from '../patterns/StateView';
import SettingGroup from '../settings/kit/SettingGroup';
import SettingNumber from '../settings/kit/SettingNumber';
import SettingRow from '../settings/kit/SettingRow';
import SettingToggle from '../settings/kit/SettingToggle';
import { CommitOnBlur, SavedLine } from '../settings/categories/autosave';
import { useAutosaveValue } from '../settings/useAutosaveSetting';
import ServerFrame from './ServerFrame';
import { useServerAccess } from './serverEntries';
import pages from '../settings/categories/SettingsPages.module.css';
import styles from './Server.module.css';
import { useSettings } from '../../contexts/SettingsContext';
import { AutoNumber } from '../settings/categories/autosave';
import { clampCoverageRetentionDays } from '../../utils/coverage';
import { clampTelemetryRetentionDays, TELEMETRY_RETENTION_DAYS_MAX, TELEMETRY_RETENTION_DAYS_MIN } from '../../utils/telemetryRangePresets';
import ActionLine from './ActionLine';

interface MaintenanceStats {
  messagesDeleted: number;
  traceroutesDeleted: number;
  routeSegmentsDeleted: number;
  neighborInfoDeleted: number;
  auditLogDeleted?: number;
  meshcoreCliHistoryDeleted?: number;
  sizeBefore: number;
  sizeAfter: number;
  timestamp: string;
}

interface MaintenanceStatus {
  maintenanceInProgress: boolean;
  enabled: boolean;
  maintenanceTime: string;
  lastRunStats: MaintenanceStats | null;
  nextScheduledRun: string | null;
  settings: Record<string, number | undefined>;
}

const MAINT_STATUS = ['workspace', 'maintenance', 'status'];
const MAINT_SIZE = ['workspace', 'maintenance', 'size'];
const ONCE = { staleTime: Infinity, refetchOnWindowFocus: false, retry: false } as const;

const formatBytes = (bytes: number) => {
  if (bytes === 0) return '0 B';
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${['B', 'KB', 'MB', 'GB', 'TB'][i]}`;
};
const when = (timestamp: string) => {
  try {
    return new Date(timestamp).toLocaleString();
  } catch {
    return timestamp;
  }
};
const totalDeleted = (s: MaintenanceStats) =>
  s.messagesDeleted + s.traceroutesDeleted + s.routeSegmentsDeleted + s.neighborInfoDeleted + (s.auditLogDeleted ?? 0) + (s.meshcoreCliHistoryDeleted ?? 0);
const message = (error: unknown) => (error instanceof Error ? error.message : 'Unknown error');

export default function StoragePage() {
  const { t } = useTranslation();
  const { isAdmin } = useServerAccess();
  return (
    <ServerFrame categoryId="storage" title={t('workspace.server.nav.storage')} scope={t('workspace.server.general_scope')} icon="database" gate="write" readOnly={!isAdmin}>
      {!isAdmin && (
        <p className={styles.pageNote}>
          <UiIcon name="info" size={16} />
          <span>{t('workspace.server.admin_note')}</span>
        </p>
      )}
      <SettingGroup title={t('workspace.server.keep_data')}>
        <KeptByJobs />
        {isAdmin && <RetentionRows />}
      </SettingGroup>
      {isAdmin && <MaintenanceGroup />}
    </ServerFrame>
  );
}

/** Non-favorite telemetry (#6829) and the Coverage Report's receptions. */
function KeptByJobs() {
  const { t } = useTranslation();
  const s = useSettings();
  return (
    <>
      <AutoNumber
        k="telemetryRetentionDays"
        id="background-jobs.telemetryRetentionDays"
        label={t('settings.telemetry_retention_days', 'Telemetry retention (days)')}
        help={t('settings.telemetry_retention_help')}
        min={TELEMETRY_RETENTION_DAYS_MIN}
        max={TELEMETRY_RETENTION_DAYS_MAX}
        parse={(raw) => clampTelemetryRetentionDays(raw)}
        onSaved={s.setTelemetryRetentionDays}
      />
      <AutoNumber
        k="coverage_retention_days"
        id="background-jobs.coverage_retention_days"
        label={t('settings.coverage_retention_days', 'RF reception retention (days)')}
        help={t('settings.coverage_retention_help')}
        min={1}
        max={90}
        parse={(raw) => clampCoverageRetentionDays(raw)}
      />
    </>
  );
}

function MaintenanceGroup() {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { canWrite } = useServerAccess();
  const [running, setRunning] = useState(false);
  // Today's reads swallow an HTTP refusal; the rows stay empty.
  const status = useQuery({ queryKey: MAINT_STATUS, queryFn: () => apiService.get<MaintenanceStatus>('/api/maintenance/status'), ...ONCE });
  const size = useQuery({ queryKey: MAINT_SIZE, queryFn: () => apiService.get<{ size: number }>('/api/maintenance/size'), ...ONCE });
  const s = status.data;

  const run = async () => {
    setRunning(true);
    showToast(t('maintenance.toast_running'), 'info');
    try {
      const result = await apiService.post<{ stats: MaintenanceStats }>('/api/maintenance/run');
      showToast(t('maintenance.toast_complete', { count: totalDeleted(result.stats), saved: formatBytes(result.stats.sizeBefore - result.stats.sizeAfter) }), 'success');
      void status.refetch();
      void size.refetch();
    } catch (error) {
      logger.error('Error running maintenance:', error);
      showToast(t('maintenance.toast_failed', { error: message(error) }), 'error');
    } finally {
      setRunning(false);
    }
  };

  const busy = running || s?.maintenanceInProgress;
  const lastRun = s?.lastRunStats;
  return (
    <SettingGroup title={t('maintenance.title')}>
      <ActionLine
        label={t('maintenance.database_size')}
        value={size.data ? formatBytes(size.data.size) : '...'}
        help={lastRun ? `${t('maintenance.last_run')}: ${when(lastRun.timestamp)} (${t('maintenance.deleted_records', { count: totalDeleted(lastRun) })})` : undefined}
      >
        <button type="button" className={pages.button} disabled={busy} onClick={() => void run()}>
          <UiIcon name="play" size={16} />
          {busy ? t('maintenance.running') : t('maintenance.run_now')}
        </button>
      </ActionLine>
      {s && (
        <MaintenanceRows
          status={s}
          readOnly={!canWrite}
          settled={() => void queryClient.invalidateQueries({ queryKey: MAINT_STATUS })}
          onWritten={(patch) => queryClient.setQueryData<MaintenanceStatus>(MAINT_STATUS, (prev) => (prev ? { ...prev, ...patch(prev) } : prev))}
        />
      )}
    </SettingGroup>
  );
}

/** Today's retention fields, in today's order, with today's fallbacks (#5870, #5892). */
const RETENTION: Array<{ key: string; status: string; labelKey: string; fallback?: string; def: number }> = [
  { key: 'messageRetentionDays', status: 'messageRetentionDays', labelKey: 'maintenance.message_retention', def: 30 },
  { key: 'tracerouteRetentionDays', status: 'tracerouteRetentionDays', labelKey: 'maintenance.traceroute_retention', def: 30 },
  { key: 'routeSegmentRetentionDays', status: 'routeSegmentRetentionDays', labelKey: 'maintenance.routesegment_retention', def: 30 },
  { key: 'neighborInfoRetentionDays', status: 'neighborInfoRetentionDays', labelKey: 'maintenance.neighborinfo_retention', def: 30 },
  { key: 'auditLogRetentionDays', status: 'auditLogRetentionDays', labelKey: 'maintenance.auditlog_retention', fallback: 'Audit Log Retention', def: 90 },
  { key: 'meshcoreCliHistoryRetentionDays', status: 'meshcoreCliHistoryRetentionDays', labelKey: 'maintenance.meshcore_cli_history_retention', fallback: 'MeshCore CLI History Retention', def: 90 },
];

interface RowsProps {
  status: MaintenanceStatus;
  readOnly: boolean;
  settled(): void;
  onWritten(patch: (prev: MaintenanceStatus) => Partial<MaintenanceStatus>): void;
}

/** One maintenance key, saved as you go: today's `POST /api/settings` with that key. */
function useMaintenanceKey<T>(key: string, current: T, commit: 'change' | 'blur', serialize: (v: T) => string, apply: (prev: MaintenanceStatus, v: T) => Partial<MaintenanceStatus>, props: RowsProps) {
  const { t } = useTranslation();
  return useAutosaveValue<T>(current, {
    commit,
    same: (v) => v === current,
    write: async (v) => {
      await apiService.post('/api/settings', { [key]: serialize(v) });
      props.onWritten((prev) => apply(prev, v));
    },
    settled: props.settled,
    errorText: (e) => t('maintenance.toast_settings_failed', { error: message(e) }),
  });
}

function MaintenanceRows(props: RowsProps) {
  const { t } = useTranslation();
  const { status: s, readOnly } = props;
  const [enabled, setEnabled, enabledStatus] = useMaintenanceKey('maintenanceEnabled', s.enabled, 'change', (v) => (v ? 'true' : 'false'), (_p, v) => ({ enabled: v }), props);
  const [time, setTime, timeStatus] = useMaintenanceKey('maintenanceTime', s.maintenanceTime, 'change', String, (_p, v) => ({ maintenanceTime: v }), props);
  return (
    <>
      <SettingRow id="backup.maintenanceEnabled" label={t('maintenance.enable_auto')} help={t('maintenance.auto_description')}>
        <SavedLine status={enabledStatus} />
        <SettingToggle checked={enabled} onChange={setEnabled} readOnly={readOnly} />
      </SettingRow>
      {enabled && (
          <SettingRow
            id="backup.maintenanceTime"
            label={t('maintenance.maintenance_time')}
            help={`${t('maintenance.next_run')}: ${s.nextScheduledRun ? new Date(s.nextScheduledRun).toLocaleString() : t('maintenance.not_scheduled')}`}
          >
            <SavedLine status={timeStatus} />
            <input type="time" className={pages.keyInput} aria-label={t('maintenance.maintenance_time')} value={time} disabled={readOnly} onChange={(e) => e.target.value && setTime(e.target.value)} />
          </SettingRow>
      )}
    </>
  );
}

function RetentionFields(props: RowsProps) {
  const { t } = useTranslation();
  return (
    <>
      <h3 className={styles.subTitle}>{t('workspace.server.retention_days')}</h3>
      {RETENTION.map((r) => (
        <RetentionRow key={r.key} field={r} {...props} />
      ))}
      <p className={styles.cardPara}>
        {t('maintenance.retention_hint')}
        {!props.status.enabled && ` ${t('workspace.server.retention_auto_off')}`}
      </p>
    </>
  );
}

/**
 * The six retention rows on their own page (phone, s13n7: `/server/backup/retention`), read from
 * the same maintenance status as the page above it (one read, shared).
 */
export function RetentionRows() {
  const queryClient = useQueryClient();
  const { canWrite } = useServerAccess();
  const status = useQuery({ queryKey: MAINT_STATUS, queryFn: () => apiService.get<MaintenanceStatus>('/api/maintenance/status'), ...ONCE });
  if (status.isError) return <StateView kind="error" onRetry={() => void status.refetch()} />;
  if (!status.data) return <StateView kind="loading" />;
  return (
    <RetentionFields
      status={status.data}
      readOnly={!canWrite}
      settled={() => void queryClient.invalidateQueries({ queryKey: MAINT_STATUS })}
      onWritten={(patch) => queryClient.setQueryData<MaintenanceStatus>(MAINT_STATUS, (prev) => (prev ? { ...prev, ...patch(prev) } : prev))}
    />
  );
}

function RetentionRow({ field, ...props }: RowsProps & { field: (typeof RETENTION)[number] }) {
  const { t } = useTranslation();
  const current = props.status.settings[field.status] ?? field.def;
  const [value, set, status] = useMaintenanceKey<number>(field.key, current, 'blur', String, (prev, v) => ({ settings: { ...prev.settings, [field.status]: v } }), props);
  const label = t(field.labelKey, field.fallback ?? field.labelKey);
  return (
    <SettingRow id={`backup.${field.key}`} label={label}>
      <SavedLine status={status} />
      <CommitOnBlur status={status}>
        <SettingNumber value={value} onChange={set} min={7} max={365} readOnly={props.readOnly} />
      </CommitOnBlur>
      <span className={styles.unit}>{t('common.days')}</span>
    </SettingRow>
  );
}
