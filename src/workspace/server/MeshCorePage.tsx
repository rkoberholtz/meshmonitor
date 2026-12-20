/**
 * Global Settings › MeshCore: what applies to every MeshCore device.
 *
 * - MeshCore Messaging: channel auto-retry, CLI reply timeout, cross-source
 *   hop names (settings:write, so a non-admin writer changes them, as today).
 * - MeshWars (ServiceGroups): admins only, so nothing of it is read for others.
 *
 * Mesh impact: the channel auto-retry is today's opt-in, one-shot resend of
 * an automated channel send that heard no repeater in 30 s; its row carries
 * the Sends line. Nothing else here sends on the mesh.
 */
import { useTranslation } from 'react-i18next';
import { useSettings } from '../../contexts/SettingsContext';
import SendsLine from '../patterns/SendsLine';
import SettingGroup from '../settings/kit/SettingGroup';
import { AutoNumber, AutoToggle } from '../settings/categories/autosave';
import { int, on01 } from '../you/preferences/prefValues';
import { MeshWarsGroup } from './ServiceGroups';
import ServerFrame from './ServerFrame';
import { useServerAccess } from './serverEntries';

const cliTimeout = (raw?: string) => Math.min(60, Math.max(1, int(15)(raw)));

export default function MeshCorePage() {
  const { t } = useTranslation();
  const { isAdmin } = useServerAccess();
  return (
    <ServerFrame categoryId="meshcore" title={t('workspace.server.nav.meshcore')} scope={t('workspace.server.general_scope')} icon="radio" gate="write">
      <MeshCoreRows />
      {isAdmin && <MeshWarsGroup />}
    </ServerFrame>
  );
}

function MeshCoreRows() {
  const { t } = useTranslation();
  const s = useSettings();
  return (
    <SettingGroup title={t('settings.meshcore_messaging', 'MeshCore Messaging')}>
      <AutoToggle
        k="meshcoreChannelRetryEnabled"
        id="general.meshcoreChannelRetryEnabled"
        label={t('settings.meshcore_channel_retry_enabled', 'Auto-retry automated MeshCore channel sends')}
        help={
          <>
            {t(
              'settings.meshcore_channel_retry_description',
              'When enabled, an AUTOMATED MeshCore channel/broadcast message (Automation Engine, Auto-Acknowledge, auto-responder, auto-announce and timer triggers) that hears no repeaters within 30 seconds is resent exactly once. User-initiated sends are never retried. This is opt-in, channel-only, and one-shot — distinct from the always-on retry for direct messages. You may occasionally see a duplicate on the mesh.',
            )}
            <SendsLine>{t('workspace.prefs.meshcore_retry_sends')}</SendsLine>
          </>
        }
        {...on01(false)}
        onSaved={s.setMeshcoreChannelRetryEnabled}
      />
      <AutoNumber
        k="meshcoreCliTimeoutSeconds"
        id="general.meshcoreCliTimeoutSeconds"
        label={t('settings.meshcore_cli_timeout_label', 'Remote CLI reply timeout (seconds)')}
        help={t(
          'settings.meshcore_cli_timeout_description',
          'How long the MeshCore CLI console (repeater/room-server remote admin and the local device console) waits for a reply before giving up, so you can re-fire a command. Lower it when your repeater is in direct range to avoid waiting the full default. Range 1–60s; default 15s.',
        )}
        min={1}
        max={60}
        parse={cliTimeout}
      />
      <AutoToggle
        k="meshcoreCrossSourceHopResolution"
        id="general.meshcoreCrossSourceHopResolution"
        label={t('settings.meshcore_cross_source_hops_label', 'Use other sources to resolve unknown hops')}
        help={t(
          'settings.meshcore_cross_source_hops_description',
          'When a relay hash in a MeshCore message route matches none of this source\'s contacts, look it up in the other MeshCore sources you can read, including MQTT feeds (MQTT nodes count only once a signed advert from them has checked out). Those names are marked "via <source>", and a hash that several nodes share is shown as a guess with a question mark. Display only: nothing is sent. Off by default.',
        )}
        {...on01(false)}
      />
    </SettingGroup>
  );
}
