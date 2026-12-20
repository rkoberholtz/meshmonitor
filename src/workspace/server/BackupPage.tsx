/**
 * Global Settings › Backups. Admins only, as today's Backup section (#6647):
 * every route behind it is admin-only on the server. What is kept and for how
 * long is Storage & cleanup's (StoragePage).
 *
 * - System backups (today's SystemBackupSection): Create (admins, as the
 *   route), the saved backups read once on open and after a create or a
 *   delete (admins; today's "View Saved Backups" list, drawn inline), each
 *   with today's download and delete (asks with today's words). Automatic
 *   backups: today's toggle, time and count, saved as you go through today's
 *   `POST /api/system/backup/settings` (admins, #6647). Restore has no
 *   button: today's RESTORE_FROM_BACKUP note (s13n4).
 * - Danger zone (today's SystemRestartSection, admins only): Restart in
 *   Docker, else Shut down; one `POST /api/system/restart` after today's
 *   confirm, then today's toast and, in Docker, today's reload after 5 s.
 *
 * Mesh impact: none. This is the MeshMonitor server and its database.
 */
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import { useToast } from '../../components/ToastContainer';
import apiService, { ApiError } from '../../services/api';
import { logger } from '../../utils/logger';
import ConfirmSheet from '../patterns/ConfirmSheet';
import DangerZone from '../patterns/DangerZone';
import SettingGroup from '../settings/kit/SettingGroup';
import SettingNumber from '../settings/kit/SettingNumber';
import SettingRow from '../settings/kit/SettingRow';
import SettingToggle from '../settings/kit/SettingToggle';
import { CommitOnBlur, SavedLine } from '../settings/categories/autosave';
import { useAutosaveValue } from '../settings/useAutosaveSetting';
import ActionLine from './ActionLine';
import ServerFrame from './ServerFrame';
import { useServerAccess } from './serverEntries';
import pages from '../settings/categories/SettingsPages.module.css';
import styles from './Server.module.css';

interface SystemBackupFile {
  dirname: string;
  timestamp: string;
  type: 'manual' | 'automatic';
  size: number;
  tableCount: number;
  meshmonitorVersion: string;
}

interface BackupSettings {
  enabled: boolean;
  maxBackups: number;
  backupTime: string;
}

const BACKUP_SETTINGS = ['workspace', 'systemBackup', 'settings'];
const BACKUP_LIST = ['workspace', 'systemBackup', 'list'];
const ONCE = { staleTime: Infinity, refetchOnWindowFocus: false, retry: false } as const;

/** Today's sizes (SystemBackupSection, DatabaseMaintenanceSection). */
const fileSize = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
const when = (timestamp: string) => {
  try {
    return new Date(timestamp).toLocaleString();
  } catch {
    return timestamp;
  }
};
const message = (error: unknown) => (error instanceof Error ? error.message : 'Unknown error');

export default function BackupPage() {
  const { t } = useTranslation();
  return (
    <ServerFrame categoryId="backup" title={t('workspace.server.nav.backup')} scope={t('workspace.server.scope_admins')} icon="server" gate="admin" needsSettings={false}>
      <BackupGroups />
      <RestartZone />
    </ServerFrame>
  );
}

function BackupGroups() {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { isAdmin } = useServerAccess();
  const canSchedule = isAdmin;
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The list route is admins only: nobody else asks for it.
  const list = useQuery({ queryKey: BACKUP_LIST, queryFn: () => apiService.get<SystemBackupFile[]>('/api/system/backup/list'), enabled: isAdmin, ...ONCE });
  const settings = useQuery({ queryKey: BACKUP_SETTINGS, queryFn: () => apiService.get<Partial<BackupSettings>>('/api/system/backup/settings'), ...ONCE });
  // Today's defaults for a missing answer.
  const withDefaults = (d?: Partial<BackupSettings>): BackupSettings => ({
    enabled: d?.enabled || false,
    maxBackups: d?.maxBackups || 7,
    backupTime: d?.backupTime || '03:00',
  });
  const stored = withDefaults(settings.data);
  // Today's write: the whole schedule in one request. One at a time, each from the schedule the last
  // write left in the cache, so a second edit made while the first is in flight does not undo it.
  const chain = useRef<Promise<void>>(Promise.resolve());
  const writeSchedule = (patch: Partial<BackupSettings>) => {
    const run = chain.current
      .catch(() => undefined)
      .then(async () => {
        const next = { ...withDefaults(queryClient.getQueryData<Partial<BackupSettings>>(BACKUP_SETTINGS)), ...patch };
        await apiService.post('/api/system/backup/settings', next);
        queryClient.setQueryData(BACKUP_SETTINGS, next);
      });
    chain.current = run;
    return run;
  };
  const [enabled, setEnabled, enabledStatus] = useAutosaveValue<boolean>(stored.enabled, {
    commit: 'change',
    same: (v) => v === stored.enabled,
    write: (v) => writeSchedule({ enabled: v }),
    settled: () => void queryClient.invalidateQueries({ queryKey: BACKUP_SETTINGS }),
    errorText: (e) => t('system_backup.toast_settings_failed', { error: message(e) }),
  });
  const [time, setTime, timeStatus] = useAutosaveValue<string>(stored.backupTime, {
    commit: 'change',
    same: (v) => v === stored.backupTime,
    write: (v) => writeSchedule({ backupTime: v }),
    settled: () => void queryClient.invalidateQueries({ queryKey: BACKUP_SETTINGS }),
    errorText: (e) => t('system_backup.toast_settings_failed', { error: message(e) }),
  });
  const [keep, setKeep, keepStatus] = useAutosaveValue<number>(stored.maxBackups, {
    commit: 'blur',
    same: (v) => v === stored.maxBackups,
    write: (v) => writeSchedule({ maxBackups: v }),
    settled: () => void queryClient.invalidateQueries({ queryKey: BACKUP_SETTINGS }),
    errorText: (e) => t('system_backup.toast_settings_failed', { error: message(e) }),
  });

  const create = async () => {
    setCreating(true);
    showToast(t('system_backup.toast_creating'), 'info');
    try {
      const result = await apiService.post<{ dirname: string }>('/api/system/backup');
      showToast(t('system_backup.toast_backup_created', { dirname: result.dirname }), 'success');
      void list.refetch();
    } catch (error) {
      logger.error('Error creating system backup:', error);
      // Today's preference: the route's `details`, else the message.
      const body = error instanceof ApiError ? (error.body as { details?: unknown } | undefined) : undefined;
      showToast(t('system_backup.toast_backup_failed', { error: typeof body?.details === 'string' ? body.details : message(error) }), 'error');
    } finally {
      setCreating(false);
    }
  };

  const download = async (dirname: string) => {
    try {
      showToast(t('system_backup.toast_downloading'), 'info');
      await apiService.download(`/api/system/backup/download/${encodeURIComponent(dirname)}`, { filename: `${dirname}.tar.gz` });
      showToast(t('system_backup.toast_downloaded'), 'success');
    } catch (error) {
      logger.error('Error downloading system backup:', error);
      showToast(t('system_backup.toast_download_failed', { error: message(error) }), 'error');
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await apiService.delete(`/api/system/backup/delete/${encodeURIComponent(deleting)}`);
      showToast(t('system_backup.toast_deleted'), 'success');
      setDeleting(null);
      void list.refetch();
    } catch (error) {
      logger.error('Error deleting system backup:', error);
      // The backup is still there: the sheet stays, so Delete can be pressed again or cancelled (#6365).
      showToast(t('system_backup.toast_delete_failed', { error: message(error) }), 'error');
    } finally {
      setBusy(false);
    }
  };

  const backups = list.data ?? [];
  return (
    <>
      <SettingGroup title={t('workspace.server.system_backups')}>
        <ActionLine
          label={t('system_backup.manual_title')}
          help={isAdmin ? t('system_backup.manual_description') : t('workspace.server.backup_admin_only')}
        >
          <button type="button" className={`${pages.button} ${pages.primary}`} disabled={!isAdmin || creating} onClick={() => void create()}>
            <UiIcon name="download" size={16} />
            {creating ? t('system_backup.creating') : t('system_backup.create_button')}
          </button>
        </ActionLine>
        {isAdmin &&
          (list.isError ? (
            <p className={styles.cardPara}>{t('system_backup.toast_list_failed', { error: message(list.error) })}</p>
          ) : list.data && backups.length === 0 ? (
            <p className={styles.cardPara}>{t('system_backup.no_backups')}</p>
          ) : (
            backups.map((b) => (
              <div key={b.dirname} className={pages.infoRow} data-testid="system-backup">
                <div className={pages.infoText}>
                  <span className={pages.infoLabel}>{when(b.timestamp)}</span>
                  <span className={pages.infoHelp}>
                    {[b.type === 'automatic' ? t('backup_management.type_auto') : t('backup_management.type_manual'), fileSize(b.size), `v${b.meshmonitorVersion}`, `${t('system_backup.table_tables')} ${b.tableCount}`].join(' · ')}
                  </span>
                  <code className={styles.code}>{b.dirname}</code>
                </div>
                <button type="button" className={pages.iconButton} aria-label={`${t('backup_management.download')} ${b.dirname}`} title={t('backup_management.download')} onClick={() => void download(b.dirname)}>
                  <UiIcon name="download" size={18} />
                </button>
                <button type="button" className={pages.iconButton} aria-label={`${t('backup_management.delete')} ${b.dirname}`} title={t('backup_management.delete')} onClick={() => setDeleting(b.dirname)}>
                  <UiIcon name="delete" size={18} />
                </button>
              </div>
            ))
          ))}
        <SettingRow id="backup.autoBackupEnabled" label={t('system_backup.enable_auto')} help={t('system_backup.auto_description')}>
          <SavedLine status={enabledStatus} />
          <SettingToggle checked={enabled} onChange={setEnabled} readOnly={!canSchedule || !settings.data} />
        </SettingRow>
        {enabled && (
          <>
            <SettingRow id="backup.backupTime" label={t('system_backup.backup_time')}>
              <SavedLine status={timeStatus} />
              <input type="time" className={pages.keyInput} aria-label={t('system_backup.backup_time')} value={time} disabled={!canSchedule} onChange={(e) => e.target.value && setTime(e.target.value)} />
            </SettingRow>
            <SettingRow id="backup.maxBackups" label={t('system_backup.max_backups')} help={t('system_backup.max_backups_hint')}>
              <SavedLine status={keepStatus} />
              <CommitOnBlur status={keepStatus}>
                <SettingNumber value={keep} onChange={setKeep} min={1} max={365} readOnly={!canSchedule} />
              </CommitOnBlur>
            </SettingRow>
          </>
        )}
      </SettingGroup>
      <p className={styles.restore}>
        <UiIcon name="info" size={16} />
        <span>
          <strong>{t('system_backup.restore_warning_title')}</strong> {t('system_backup.restore_warning_description')}
        </span>
      </p>
      <ConfirmSheet
        open={deleting !== null}
        title={t('backup_management.delete')}
        body={<p className={pages.para}>{t('system_backup.confirm_delete', { dirname: deleting ?? '' })}</p>}
        confirmLabel={t('backup_management.delete')}
        danger
        busy={busy}
        submitOnEnter={false}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}

function RestartZone() {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const { isAdmin } = useServerAccess();
  const [asking, setAsking] = useState(false);
  const [restarting, setRestarting] = useState(false);
  // Today's read, admins only (SystemRestartSection is drawn for admins).
  const system = useQuery({ queryKey: ['workspace', 'systemStatus', 'isDocker'], queryFn: () => apiService.get<{ isDocker?: boolean }>('/api/system/status'), enabled: isAdmin, ...ONCE });

  if (!isAdmin) {
    return (
      <DangerZone title={t('workspace.server.danger_zone')}>
        <p className={styles.cardPara}>{t('settings.restart_admin_only')}</p>
      </DangerZone>
    );
  }
  if (!system.data) return null;
  const docker = !!system.data.isDocker;
  const action = docker ? t('settings.restart_action') : t('settings.shutdown_action');

  const restart = async () => {
    setRestarting(true);
    try {
      const result = await apiService.restartContainer();
      showToast(result.message, 'success');
      setAsking(false);
      // Today's: the container comes back by itself, so the page reloads once.
      if (docker) setTimeout(() => window.location.reload(), 5000);
    } catch (error) {
      logger.error(`Error ${action}ing:`, error);
      showToast(t('settings.restart_failed', { action }), 'error');
      setRestarting(false);
      setAsking(false);
    }
  };

  return (
    <DangerZone title={t('workspace.server.danger_zone')}>
      <ActionLine
        label={docker ? t('settings.restart_container_title') : t('settings.shutdown_title')}
        help={docker ? t('settings.restart_container_description') : t('settings.shutdown_description')}
      >
        <button type="button" className={`${pages.button} ${pages.dangerButton}`} disabled={restarting} onClick={() => setAsking(true)}>
          <UiIcon name={docker ? 'refresh' : 'power'} size={16} />
          {restarting ? (docker ? t('settings.restarting') : t('settings.shutting_down')) : docker ? t('settings.restart_button') : t('settings.shutdown_button')}
        </button>
      </ActionLine>
      <ConfirmSheet
        open={asking}
        title={t('settings.confirm_restart_title', { action })}
        body={<p className={pages.para}>{docker ? t('settings.confirm_restart_docker') : t('settings.confirm_restart_manual')}</p>}
        confirmLabel={docker ? t('settings.restart_button') : t('settings.shutdown_button')}
        danger
        busy={restarting}
        submitOnEnter={false}
        onConfirm={restart}
        onCancel={() => setAsking(false)}
      />
    </DangerZone>
  );
}
