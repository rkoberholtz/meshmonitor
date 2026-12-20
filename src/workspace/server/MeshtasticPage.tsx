/**
 * Global Settings › Meshtastic: what applies to every Meshtastic device.
 *
 * - Encryption: PKI direct message decryption (today's global switch, which
 *   forgets every stored key when turned off, as today, with no confirm) and
 *   the Reliable PKI default.
 * - Remote administration: today's admin command attempts (1–10).
 * - Virtual Node message replay and the MQTT root directory (ServiceGroups).
 * Admins change them; the server keeps these keys for admins, so a settings
 * writer sees only Virtual Node replay, view only, as today.
 *
 * Mesh impact: Reliable PKI "As needed" sends a node your node info first, at
 * most once an hour per node (today's per-node timer, stored in the database;
 * a save changes only the mode). Each extra admin command attempt is airtime,
 * as its help says.
 */
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import SendsLine from '../patterns/SendsLine';
import SettingGroup from '../settings/kit/SettingGroup';
import { AutoNumber, AutoSelect, AutoToggle } from '../settings/categories/autosave';
import { Warn } from '../settings/categories/RowParts';
import { MqttRootGroup, VnReplayGroup } from './ServiceGroups';
import ServerFrame from './ServerFrame';
import { useServerAccess } from './serverEntries';
import pages from '../settings/categories/SettingsPages.module.css';
import styles from './Server.module.css';

type ReliableMode = 'off' | 'asNeeded' | 'avoid';
const parseReliable = (v?: string): ReliableMode => (v === 'asNeeded' || v === 'avoid' ? v : 'off');

export default function MeshtasticPage() {
  const { t } = useTranslation();
  const { isAdmin } = useServerAccess();
  return (
    <ServerFrame categoryId="meshtastic" title={t('workspace.server.nav.meshtastic')} scope={t('workspace.server.general_scope')} icon="radioSignal" gate="write" readOnly={!isAdmin}>
      {isAdmin ? (
        <>
          <EncryptionGroup />
          <RemoteAdminGroup />
          <VnReplayGroup />
          <MqttRootGroup />
        </>
      ) : (
        <>
          <p className={styles.pageNote}>
            <UiIcon name="info" size={16} />
            <span>{t('workspace.server.admin_note')}</span>
          </p>
          <VnReplayGroup />
        </>
      )}
    </ServerFrame>
  );
}

function RemoteAdminGroup() {
  const { t } = useTranslation();
  return (
    <SettingGroup title={t('settings.remote_admin_section', 'Remote Administration')}>
      <AutoNumber
        k="adminRetryAttempts"
        id="security.adminRetryAttempts"
        label={t('settings.admin_retry_attempts_label', 'Admin command attempts')}
        help={t('settings.admin_retry_attempts_description', 'How many times a remote admin command is attempted before giving up. Only a command that gets NO reply is retried — one the node explicitly refuses is never resent. Raise this for nodes on weak or lossy links. Each extra attempt is additional airtime, so the default of 1 sends exactly once. Range 1–10; default 1.')}
        min={1}
        max={10}
        parse={(raw) => {
          const n = parseInt(raw || '1', 10);
          return Number.isFinite(n) ? Math.min(10, Math.max(1, n)) : 1;
        }}
      />
    </SettingGroup>
  );
}

function EncryptionGroup() {
  const { t } = useTranslation();
  const modeLabel = (m: ReliableMode) =>
    m === 'asNeeded' ? t('settings.reliable_pki.mode_as_needed', 'As needed') : m === 'avoid' ? t('settings.reliable_pki.mode_avoid', 'Avoid PKI') : t('settings.reliable_pki.mode_off', 'Off');
  return (
    <SettingGroup title={t('workspace.server.encryption')}>
      <AutoToggle
        k="pkiDmDecryptionGloballyEnabled"
        id="security.pkiDmDecryptionGloballyEnabled"
        label={t('settings.pki_dm.enable', 'Enable PKI direct message decryption')}
        help={t('settings.pki_dm.description', "Master switch for decrypting PKI-encrypted direct messages server-side so they appear in the unified Messages view. Off by default. When on, you can enable it per source under that source's Configuration tab (which stores that node's private key, encrypted). Turning this off forgets every stored key and stops all decryption. Requires SESSION_SECRET to be configured.")}
        parse={(raw) => raw === 'true'}
        serialize={(v) => (v ? 'true' : 'false')}
      />
      <AutoSelect
        segmented
        stacked
        k="reliablePkiMode"
        id="security.reliablePkiMode"
        label={t('settings.reliable_pki.global_label', 'Reliable PKI (default for every source)')}
        help={t('settings.reliable_pki.description')}
        parse={parseReliable}
        options={(['off', 'asNeeded', 'avoid'] as const).map((m) => ({ value: m, label: modeLabel(m) }))}
        render={(mode) => (
          <div className={pages.groupNote}>
            {mode === 'avoid' ? <Warn>{t('settings.reliable_pki.avoid_warning')}</Warn> : <SendsLine>{t('settings.reliable_pki.cost_warning')}</SendsLine>}
          </div>
        )}
      />
    </SettingGroup>
  );
}
