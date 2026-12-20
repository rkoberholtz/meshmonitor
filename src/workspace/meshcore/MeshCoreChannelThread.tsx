/**
 * A MeshCore channel in layout D (boards 8-01, 8-02, 8-19, 8-24):
 * `/source/:id/channel/:idx`.
 *
 * - Desktop: the header (the device's state and adverts are the menu's): `# name`, its kind and message count,
 *   Scope, Mute and Clear channel messages. The phone header has Back, the
 *   bell and ⋯ (Clear), with Scope under it.
 * - Messages (MeshCoreThread): received ones carry today's hops and SNR, their
 *   scope and Route details; ours carry "Sent as", the heard-by box (relayed
 *   repeaters, a required one "not relayed yet"), the required-repeater note
 *   and the resends left. Message actions are today's: Reply (mentions the
 *   sender, replies on that scope), React, Translate, Resend (asks first), Copy
 *   and Delete (asks first).
 * - The composer (today's byte budget and mentions) says what Send transmits:
 *   one flood message, scoped or not. A channel that cannot send shows one line
 *   instead: a virtual channel (its key is not on the radio), a keyed one from
 *   another source, receive-only, no write grant, or a guest.
 *
 * The page itself is MeshCoreConversation, shared with direct messages.
 */
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { MuteMenu } from '../../components/notifications/MuteMenu';
import { RESEND_MAX } from '../../components/MeshCore/meshcoreResend';
import { useOptionalChannelMuteSettings } from '../../contexts/SettingsContext';
import { meshcoreChannelDataAvailable } from '../../utils/mcoImage/imageBudget';
import { meshcoreChannelMaxBytes } from '../../utils/meshcoreMessageLimits';
import { rememberChannel } from '../shell/lastChannel';
import { useIsPhone } from '../shell/useIsPhone';
import MeshCoreConversation from './MeshCoreConversation';
import ScopeMenu from './ScopeMenu';
import { channelKind, channelName } from './meshcoreLabels';
import { useMeshCoreRuntime } from './runtime';
import { useMeshCoreChannel } from './useMeshCoreChannel';
import { mcKeys } from './useMeshCoreLists';
import threadStyles from '../chat/ChannelThread.module.css';

export default function MeshCoreChannelThread({ idx }: { idx: number }) {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const queryClient = useQueryClient();
  const { sourceId, meshCore, receiveOnly } = useMeshCoreRuntime();
  const ch = useMeshCoreChannel(idx);
  const mute = useOptionalChannelMuteSettings();
  useEffect(() => rememberChannel(sourceId, idx), [sourceId, idx]);
  const self = meshCore.status?.localNode;
  const channel = ch.channel;
  const name = channel ? channelName(t, channel) : t('meshcore.channels.unnamed', 'Channel {{idx}}', { idx });
  const noteText = channel?.virtual
    ? t('meshcore.channels.virtual_title')
    : channel?.readOnly
      ? t('meshcore.channels.keyed_read_only')
      : receiveOnly
        ? t('meshcore.receive_only.control_tooltip')
        : null;
  const refreshMutes = () => void queryClient.invalidateQueries({ queryKey: mcKeys.mutes(sourceId) });
  const muteMenu = mute && (
    <MuteMenu
      muted={mute.isChannelMuted(idx)}
      onMute={async (until) => {
        await mute.muteChannel(idx, until);
        refreshMutes();
      }}
      onUnmute={async () => {
        await mute.unmuteChannel(idx);
        refreshMutes();
      }}
      buttonClassName={isPhone ? threadStyles.icon : threadStyles.button}
      alignRight
    />
  );
  const scopeMenu = ch.canSend && ch.connected && !channel?.virtual && (
    <ScopeMenu channelName={name} scope={ch.scope} receiveOnly={receiveOnly} phone={isPhone} />
  );
  const kindLine = channel?.virtual ? t('workspace.meshcore.virtual_tag') : t(`workspace.meshcore.kind_${channel ? channelKind(channel) : 'private'}`);
  const maxBytes = meshcoreChannelMaxBytes(self?.name);

  return (
    <MeshCoreConversation
      conv={ch}
      kind="channel"
      id={`channel-${idx}`}
      title={`# ${name}`}
      label={`# ${name}`}
      subtitle={[kindLine, ch.count !== null ? t('workspace.meshcore.message_count', { count: ch.count }) : null].filter(Boolean).join(' · ')}
      target={{ kind: 'channel', channel: idx, name }}
      tools={!isPhone && scopeMenu}
      mute={muteMenu}
      phoneRow={scopeMenu}
      noteText={noteText}
      missing={!ch.listPending && !channel}
      hideComposer={!channel}
      sends={ch.scope.send ? t('workspace.meshcore.sends_scoped', { scope: ch.scope.send }) : t('workspace.meshcore.sends_unscoped')}
      sendsReaction={t('workspace.meshcore.sends_reaction', { channel: name })}
      sendsResend={(left) => t('workspace.meshcore.sends_resend', { left, max: RESEND_MAX })}
      scope={ch.scope.send}
      maxBytes={maxBytes}
      // A picture leaves as group data on a companion that can send it (#6680); no sender-name override here.
      imageChannelDataSenderName={meshcoreChannelDataAvailable({ isChannel: true, firmwareVer: self?.firmwareVer }) ? (self?.name ?? '') : undefined}
      emptyText={t('meshcore.no_messages', 'No messages on this channel yet')}
      clear={{
        label: t('meshcore.clear_channel', 'Clear channel messages'),
        body: t('meshcore.confirm_clear_channel', 'Clear all messages on this channel? This cannot be undone.'),
      }}
      menuLabel={t('channels.channel_options', 'Channel options')}
      onReply={ch.replyScope}
    />
  );
}
