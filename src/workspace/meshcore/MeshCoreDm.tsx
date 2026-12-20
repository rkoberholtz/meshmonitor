/**
 * A contact's direct messages on a MeshCore device: `/source/:id/dm/<key>`,
 * in the channel's layout (MeshCoreConversation). Our messages show their
 * delivery; the contact's name opens its node page, which holds what today's
 * DM view lists under the messages (path, telemetry, remote admin, ignore).
 *
 * A repeater cannot receive direct messages (#3755), so its address opens its
 * node page. Send is one direct message per press; nothing here retries.
 */
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { UiIcon } from '../../components/icons';
import { MuteMenu } from '../../components/notifications/MuteMenu';
import { canonicalizePeerKey } from '../../components/MeshCore/meshcoreUnreadStore';
import { MeshCoreNotOnDeviceNotice } from '../../components/MeshCore/MeshCoreNotOnDeviceNotice';
import { RESEND_MAX } from '../../components/MeshCore/meshcoreResend';
import { meshcoreRoleLabel, meshcoreRoleLabelKey } from '../../components/MeshCore/meshcoreRole';
import { useAuth } from '../../contexts/AuthContext';
import { useOptionalMuteSettings, useSettings } from '../../contexts/SettingsContext';
import { formatRelativeTime } from '../../utils/datetime';
import { meshcoreLastHeardMs } from '../../utils/meshcoreAge';
import { MESHCORE_MAX_MESSAGE_BYTES_DM } from '../../utils/meshcoreMessageLimits';
import StateView from '../patterns/StateView';
import { useIsPhone } from '../shell/useIsPhone';
import MeshCoreConversation from './MeshCoreConversation';
import { mcKeys } from './meshcoreQueries';
import { useMeshCoreRuntime } from './runtime';
import { useMeshCoreDm } from './useMeshCoreDm';
import threadStyles from '../chat/ChannelThread.module.css';
import styles from './MeshCoreChannelThread.module.css';
import headerStyles from '../chat/DmHeader.module.css';

const REPEATER = 2;

export default function MeshCoreDm({ publicKey, draft }: { publicKey: string; draft: string | null }) {
  const { sourceId, meshCore } = useMeshCoreRuntime();
  // A link can carry a key prefix; contacts settle which key it is, so wait for them.
  if (!meshCore.hasLoadedOnce) return <StateView kind="loading" page />;
  const peer = canonicalizePeerKey(publicKey, meshCore.contacts);
  if (meshCore.contacts.find((c) => c.publicKey === peer)?.advType === REPEATER) {
    return <Navigate replace to={`/source/${encodeURIComponent(sourceId)}/node/${encodeURIComponent(peer)}`} />;
  }
  return <Conversation key={peer} peer={peer} draft={draft} />;
}

function Conversation({ peer, draft }: { peer: string; draft: string | null }) {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const queryClient = useQueryClient();
  const { timeFormat, dateFormat } = useSettings();
  const { sourceId, meshCore, receiveOnly } = useMeshCoreRuntime();
  const { hasPermission } = useAuth();
  const { status, actions } = meshCore;
  const conv = useMeshCoreDm(peer);
  const mute = useOptionalMuteSettings();
  const contact = meshCore.contacts.find((c) => c.publicKey === peer);
  const name = contact?.advName || contact?.name || `${peer.slice(0, 8)}…`;
  const heard = contact ? meshcoreLastHeardMs(contact) : null;
  const subtitle = [
    contact ? t(meshcoreRoleLabelKey(contact.advType), meshcoreRoleLabel(contact.advType)) : null,
    typeof contact?.pathLen === 'number' && contact.pathLen >= 0 ? t('workspace.meshcore.hops', { count: contact.pathLen }) : null,
    heard ? t('messages.last_seen', { time: formatRelativeTime(heard, timeFormat, dateFormat) }) : null,
  ].filter(Boolean).join(' · ');
  const refreshMutes = () => void queryClient.invalidateQueries({ queryKey: mcKeys.mutes(sourceId) });

  return (
    <MeshCoreConversation
      conv={conv}
      kind="dm"
      id={`dm-${peer}`}
      title={
        <Link className={headerStyles.name} to={`/source/${encodeURIComponent(sourceId)}/node/${encodeURIComponent(peer)}`}>
          {name}
          <UiIcon name="chevronRight" size={16} />
        </Link>
      }
      label={name}
      subtitle={subtitle}
      target={{ kind: 'dm', nodeId: peer, name }}
      mute={
        mute && (
          <MuteMenu
            muted={mute.isDMMuted(peer)}
            onMute={async (until) => {
              await mute.muteDM(peer, until);
              refreshMutes();
            }}
            onUnmute={async () => {
              await mute.unmuteDM(peer);
              refreshMutes();
            }}
            buttonClassName={isPhone ? threadStyles.icon : threadStyles.button}
            alignRight
          />
        )
      }
      notice={
        status?.deviceType === 1 && contact?.onDevice === false && (
          <div className={styles.dmNotice}>
            <MeshCoreNotOnDeviceNotice publicKey={peer} onAddToDevice={actions.addContactToDevice} canAdd={hasPermission('nodes', 'write', { sourceId }) && !!status.connected} />
          </div>
        )
      }
      noteText={receiveOnly ? t('meshcore.receive_only.control_tooltip') : null}
      sends={t('workspace.meshcore.sends_dm', { name })}
      sendsReaction={t('workspace.meshcore.sends_dm_reaction', { name })}
      sendsResend={(left) => t('workspace.meshcore.sends_dm_resend', { name, left, max: RESEND_MAX })}
      scope=""
      maxBytes={MESHCORE_MAX_MESSAGE_BYTES_DM}
      emptyText={t('workspace.meshcore.dm_empty')}
      clear={{ label: t('workspace.meshcore.clear_dm'), body: t('workspace.meshcore.clear_dm_confirm', { name }) }}
      menuLabel={t('workspace.meshcore.dm_options')}
      initialDraft={draft}
    />
  );
}
