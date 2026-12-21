/**
 * A MeshCore conversation in layout D, a channel's (MeshCoreChannelThread) or a
 * contact's direct messages (MeshCoreDm): the header, the messages with their
 * actions, heard-by box and resends, and the composer. Each page brings its
 * state (`conv`), its words and what differs (Scope, delivery).
 *
 * Every send is one request per press (or per confirm); nothing here retries
 * or arms a timer. Today's 5 s resend clock runs only while a message of ours
 * could still become resendable, as today.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import { useToast } from '../../components/ToastContainer';
import { MeshCoreClockOffset } from '../../components/MeshCore/MeshCoreClockOffset';
import { heardByModel } from '../../components/MeshCore/HeardByBubble';
import type { MeshCoreMessage } from '../../components/MeshCore/hooks/useMeshCore';
import { isReactableRow, reactionEmojiOptions } from '../../components/MeshCore/meshcoreReactionClient';
import { RESEND_MAX, resendAvailability, type ResendAvailabilityOpts } from '../../components/MeshCore/meshcoreResend';
import { useContactShareMenu } from '../../components/MeshCore/useContactShareMenu';
import { SpipImage } from '../../components/Spip/SpipImage';
import MessageDetailsModal from '../../components/diagnostics/MessageDetailsModal';
import { directSendLabel } from '../../components/MeshCore/meshcoreSendLabel';
import { getMeshCoreDirectSendState } from '../../utils/deliveryDiagnostics/status';
import { useAuth } from '../../contexts/AuthContext';
import { ComposeDraftContext, createComposeDraftStore } from '../../contexts/composeDraftStore';
import { useSettings } from '../../contexts/SettingsContext';
import { useViewTranslations } from '../../hooks/useViewTranslations';
import { STANDARD_LANGUAGES } from '../../types/translation';
import { foldReactionEmoji } from '../../utils/meshcoreReactionTarget';
import { isReactionEmoji } from '../../utils/meshcoreReactions';
import { RELAY_ADV_TYPES, requiredRepeatersHeard, type RequiredRepeaterMode } from '../../utils/meshcoreHeardBy';
import { meshcoreMessageClockOffsetMs } from '../../utils/meshcoreMessageTime';
import { parseSpip } from '../../utils/spip';
import ConfirmSheet from '../patterns/ConfirmSheet';
import RowMenu from '../patterns/RowMenu';
import Composer, { type ComposerTarget } from '../chat/Composer';
import EmojiPickerSheet from '../chat/EmojiPickerSheet';
import ReadOnlyNote from '../chat/ReadOnlyNote';
import type { MessageActionContext, MessageActionItem } from '../chat/messageActions';
import type { RowTranslationActions } from '../chat/MessageRowD';
import OfflineBanner from '../devices/OfflineBanner';
import { composerGate } from '../chat/composerGate';
import { useShellDevices } from '../shell/shellDevices';
import { useIsPhone } from '../shell/useIsPhone';
import HeardBySheet from './HeardBySheet';
import MeshCoreErrorBar from './MeshCoreErrorBar';
import { useMeshCoreRuntime } from './runtime';
import MeshCoreThread, { type McRow } from './MeshCoreThread';
import RouteDetails from './RouteDetails';
import { senderKeyOf } from './meshcoreLabels';
import threadStyles from '../chat/ChannelThread.module.css';
import styles from './MeshCoreChannelThread.module.css';

/** Today's resend clock (MeshCoreMessageStream): only while something could change. */
const RESEND_TICK_MS = 5_000;

/** One conversation's state and writes (useMeshCoreChannel, useMeshCoreDm). */
export interface ConversationState {
  messages: MeshCoreMessage[];
  ready: boolean;
  hasMore: boolean;
  loadingOlder: boolean;
  loadOlder(): void;
  entryLastRead: number | null;
  requiredKeys: string[];
  requiredMode: RequiredRepeaterMode;
  canSend: boolean;
  connected: boolean;
  send(text: string): Promise<boolean>;
  remove(m: MeshCoreMessage): Promise<boolean>;
  resend(m: MeshCoreMessage): Promise<unknown>;
  clear(): Promise<boolean>;
}

export interface MeshCoreConversationProps {
  conv: ConversationState;
  kind: 'channel' | 'dm';
  /** Within the device: re-arms the entry scroll and closes the panels when it changes. */
  id: string;
  /** The heading's content and the thread's label. */
  title: ReactNode;
  label: string;
  subtitle: string;
  target: ComposerTarget;
  /** Header controls: before and after Mute's place, and the phone's second row. */
  tools?: ReactNode;
  mute?: ReactNode;
  phoneRow?: ReactNode;
  /** Why this conversation can never send (receive-only, a virtual channel): one line in the composer's place. */
  noteText: string | null;
  /** Above the composer, which stays (a contact that is not in the radio's list). */
  notice?: ReactNode;
  /** No conversation here (an unknown channel). */
  missing?: boolean;
  hideComposer?: boolean;
  /** What Send, a reaction and a resend transmit. */
  /** A note under the compose box, where one is needed. */
  sends?: string;
  sendsReaction: string;
  sendsResend(left: number): string;
  /** The scope the heard-by sheet names for a message without its own. */
  scope: string;
  placeholder?: string;
  maxBytes: number;
  imageChannelDataSenderName?: string;
  emptyText: string;
  clear: { label: string; body: string };
  menuLabel: string;
  /** Replying is a channel's (today's rule); absent hides Reply. */
  onReply?(m: MeshCoreMessage): void;
  /** Text for the compose box on entry (Security's "Send a DM"); the user sends it. */
  initialDraft?: string | null;
}

export default function MeshCoreConversation(props: MeshCoreConversationProps) {
  const { conv: ch, noteText, id, kind } = props;
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { authStatus } = useAuth();
  const signedIn = authStatus?.authenticated === true;
  const { sources } = useShellDevices();
  const { sourceId, deviceName, meshCore } = useMeshCoreRuntime();
  const { tapbackEmojis } = useSettings();
  const base = `/source/${encodeURIComponent(sourceId)}`;
  const selfKey = meshCore.status?.localNode?.publicKey;
  const contacts = meshCore.contacts;
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const draft = useMemo(() => createComposeDraftStore(), []);
  const { initialDraft, onReply, sendsReaction, sendsResend } = props;
  useEffect(() => {
    if (initialDraft) draft.set(initialDraft);
  }, [draft, initialDraft]);

  // Sheets and panels, one at a time (D9c).
  const [route, setRoute] = useState<McRow | null>(null);
  const [heard, setHeard] = useState<McRow | null>(null);
  const [resendFor, setResendFor] = useState<MeshCoreMessage | null>(null);
  const [deleteFor, setDeleteFor] = useState<MeshCoreMessage | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [picker, setPicker] = useState<McRow | null>(null);
  const [sent, setSent] = useState<MeshCoreMessage | null>(null);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  useEffect(() => {
    setRoute(null);
    setHeard(null);
  }, [id]);

  // Repeaters the required-repeater matcher resolves path hashes against (today's set).
  const repeaters = useMemo(
    () =>
      contacts
        .filter((c) => c.publicKey && (c.advType == null || RELAY_ADV_TYPES.has(c.advType)))
        .map((c) => ({ publicKey: c.publicKey, advType: c.advType ?? null, name: c.advName || c.name || null })),
    [contacts],
  );
  const resendOpts = useMemo<ResendAvailabilityOpts | undefined>(
    () => (ch.requiredKeys.length > 0 ? { requiredRepeaterKeys: ch.requiredKeys, requiredRepeaterMode: ch.requiredMode, repeaters } : undefined),
    [ch.requiredKeys, ch.requiredMode, repeaters],
  );

  // Who may send what (today's MeshCoreChannelsView gates), and why not.
  const status = sources.find((s) => s.id === sourceId)?.status;
  const gate = composerGate(t, status, deviceName, false);
  const writeReason = ch.canSend ? undefined : t('workspace.node_menu.needs', { permission: 'messages:write' });
  const sendReason = writeReason ?? noteText ?? gate.sendReason ?? (!ch.connected ? t('meshcore.disconnected', 'Disconnected') : undefined);
  const canReact = !sendReason && meshCore.status?.reactionsOutboundEnabled === true;
  const resendLive = !sendReason;

  const [now, setNow] = useState(() => Date.now());
  const needsClock = useMemo(
    () => resendLive && ch.messages.some((m) => resendAvailability(m, selfKey, Date.now(), resendOpts).kind !== 'never'),
    [resendLive, ch.messages, selfKey, resendOpts],
  );
  useEffect(() => {
    if (!needsClock) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), RESEND_TICK_MS);
    return () => clearInterval(timer);
  }, [needsClock]);
  const resendReady = useCallback(
    (m: MeshCoreMessage) => resendLive && resendAvailability(m, selfKey, now, resendOpts).kind === 'ready',
    [resendLive, selfKey, now, resendOpts],
  );
  const left = (m: MeshCoreMessage) => Math.max(0, RESEND_MAX - (m.resendCount ?? 0));

  // Translation (today's per-row Translate and the composer's).
  const translatableIds = useMemo(
    () => ch.messages.filter((m) => m.text && !m.reactionEmoji && !m.reactionPending && parseSpip(m.text) == null).map((m) => m.id),
    [ch.messages],
  );
  const { translationSettings, viewerLang, translatedMessages, translateMessage, dismissTranslation } = useViewTranslations(sourceId, translatableIds);
  const translatable = useMemo(() => new Set(translatableIds), [translatableIds]);
  const translationActions = useMemo<RowTranslationActions>(
    () => ({ dismiss: dismissTranslation, translate: translationSettings.canTranslate ? translateMessage : undefined }),
    [dismissTranslation, translateMessage, translationSettings.canTranslate],
  );

  const byId = useMemo(() => new Map(ch.messages.map((m) => [m.id, m])), [ch.messages]);
  const actionContext = useMemo<MessageActionContext>(
    () => ({
      canSend: true,
      writeReason,
      sendReason,
      deleteReason: writeReason,
      canTranslate: translationSettings.canTranslate,
      translateHint: t('workspace.chat.translate_hint', { language: STANDARD_LANGUAGES.find((l) => l.code === viewerLang)?.name ?? viewerLang }),
      sendsTapback: sendsReaction,
      sendsResend: '',
      nodeDetails: true,
      filter: (item: MessageActionItem, msg, mine): MessageActionItem | null => {
        const m = byId.get(msg.id);
        if (!m) return null;
        switch (item.kind) {
          case 'reply':
            return onReply ? item : null;
          case 'node':
            return senderKeyOf(m, contacts) ? item : null;
          case 'react':
            return isReactableRow(m, selfKey) && meshCore.status?.reactionsOutboundEnabled === true ? item : null;
          case 'translate':
            return translatable.has(m.id) ? item : null;
          case 'resend':
            return mine && resendReady(m) ? { ...item, sends: sendsResend(left(m)) } : null;
          case 'details':
            return mine ? null : item;
          default:
            return item;
        }
      },
    }),
    [writeReason, sendReason, translationSettings.canTranslate, viewerLang, t, sendsReaction, sendsResend, onReply, byId, selfKey, meshCore.status?.reactionsOutboundEnabled, translatable, resendReady, contacts],
  );

  const react = (row: McRow, emoji: string) => {
    // Today: no second copy of a reaction we already sent here.
    if (row.chips.some((c) => c.mine && foldReactionEmoji(c.emoji) === foldReactionEmoji(emoji))) return;
    void meshCore.actions.sendReaction(row.message, emoji);
  };
  const onAction = (kind: string, row: McRow, emoji?: string) => {
    const m = row.message;
    switch (kind) {
      case 'reply': {
        // Today's MeshCore reply: an `@[Sender]:` mention, sent on the message's scope.
        const who = (m.fromName ?? row.name).trim();
        draft.set(who ? `@[${who}]: ` : '');
        onReply?.(m);
        requestAnimationFrame(() => inputRef.current?.focus());
        break;
      }
      case 'react':
        if (emoji) react(row, emoji);
        else setPicker(row);
        break;
      case 'translate':
        void translateMessage(m.id, m.text);
        break;
      case 'resend':
        setResendFor(m);
        break;
      case 'details':
        setRoute(row);
        break;
      case 'node':
        // Today's sender-name link: that contact's Node Details (the DM view).
        if (row.senderKey) void navigate(`${base}/node/${encodeURIComponent(row.senderKey)}`);
        break;
      case 'copy':
        void navigator.clipboard
          .writeText(m.text)
          .then(() => showToast(t('toast.copied_clipboard'), 'success'))
          .catch(() => showToast(t('errors.generic'), 'error'));
        break;
      case 'delete':
        setDeleteFor(m);
        break;
    }
  };

  // A direct message's delivery, in today's words; it opens the delivery details.
  const delivery = (row: McRow) => {
    const direct = getMeshCoreDirectSendState(row.message, selfKey);
    if (!direct) return null;
    return (
      <button type="button" className={styles.link} data-phone={isPhone || undefined} title={t('delivery_details.title')} onClick={() => setSent(row.message)}>
        {directSendLabel(t, direct, row.message.roundTripMs)}
      </button>
    );
  };

  const headExtra = (row: McRow) => {
    const m = row.message;
    const offset = meshcoreMessageClockOffsetMs(m);
    return (
      <>
        {offset !== null && <MeshCoreClockOffset offsetMs={offset} />}
        {m.senderNameOverride && (
          <span className={styles.sentAs} title={t('meshcore.sent_as_tooltip')}>
            <UiIcon name="user" size={12} /> {t('meshcore.sent_as', { name: m.senderNameOverride })}
          </span>
        )}
      </>
    );
  };
  const footer = (row: McRow) => {
    const m = row.message;
    const spip = parseSpip(m.text);
    const scoped = (m.scopeName != null && m.scopeName !== '') || (typeof m.scopeCode === 'number' && m.scopeCode !== 0);
    const scope = scoped ? (m.scopeName || `#${(m.scopeCode ?? 0).toString(16).padStart(4, '0')}`) : null;
    const hasRoute = !row.mine && m.hopCount !== 0 && !!m.routePath;
    const ownSend = row.mine && !!m.toPublicKey && m.messageType !== 'room_post';
    return (
      <>
        {spip && <SpipImage image={spip} code={m.text.trim()} />}
        {(scope || hasRoute) && (
          <p className={styles.meta}>
            {scope && <span title={t('meshcore.scope_tooltip', 'The region/scope this message was sent with')}>{t('workspace.meshcore.scope_of', { scope })}</span>}
            {hasRoute && (
              <button type="button" className={styles.link} data-phone={isPhone || undefined} title={t('meshcore.route_detail_tooltip')} onClick={() => setRoute(row)}>
                {t('workspace.meshcore.route_details')}
              </button>
            )}
          </p>
        )}
        {ownSend && heardBox(row)}
      </>
    );
  };

  const heardBox = (row: McRow) => {
    const m = row.message;
    const model = heardByModel(m.heardBy, ch.requiredKeys, repeaters);
    const requiredMissing = ch.requiredKeys.length > 0 && !!m.heardBy?.length && !requiredRepeatersHeard(m.heardBy, ch.requiredKeys, ch.requiredMode, repeaters);
    const missingName = model.required.find((r) => !r.entry)?.name;
    const hops = (n?: number | null) => (typeof n === 'number' ? ` · ${t('meshcore.heard_by_hops', { count: n })}` : '');
    return (
      <div className={styles.heardWrap}>
        <div className={styles.heard}>
          <button type="button" className={styles.heardButton} data-phone={isPhone || undefined} title={t('meshcore.heard_by_tooltip')} onClick={() => setHeard(row)}>
            <UiIcon name="radioSignal" size={14} /> {t('workspace.meshcore.heard_by', { count: model.greenCount })}
          </button>
          {model.required.map((r) =>
            r.entry ? (
              <span key={r.key} className={styles.chip}><UiIcon name="check" size={12} /> {(r.entry.name || r.name) + hops(r.entry.hops)}</span>
            ) : (
              <span key={r.key} className={`${styles.chip} ${styles.missing}`}>{r.name} · {t('meshcore.heard_by.not_yet', 'not relayed yet')}</span>
            ),
          )}
          {model.others.map((h, i) => (
            <span key={`${h.hash}-${i}`} className={styles.chip}><UiIcon name="check" size={12} /> {(h.name || h.hash) + hops(h.hops)}</span>
          ))}
        </div>
        {requiredMissing && (
          <p className={styles.warn}>
            {t('meshcore.heard_by_required_tooltip', { count: m.heardBy!.length, name: missingName ?? t('meshcore.required_repeater.count', { count: ch.requiredKeys.length, defaultValue: '{{count}} required repeaters' }) })}
          </p>
        )}
        {resendReady(m) && <p className={styles.left}>{t('meshcore.resend.remaining', { count: left(m), max: RESEND_MAX })}</p>}
      </div>
    );
  };

  const mentionCandidates = useMemo(
    () =>
      contacts
        .map((c) => ({ id: c.publicKey, longName: (c.advName ?? c.name ?? '').trim(), shortName: '', lastSeen: c.lastSeen ?? c.lastAdvert ?? 0 }))
        .filter((c) => c.longName)
        .sort((a, b) => b.lastSeen - a.lastSeen)
        .map(({ id, longName, shortName }) => ({ id, longName, shortName })),
    [contacts],
  );
  // Today's + menu (#6370): inserting a token sends nothing; Send transmits it as any message.
  const selfNode = meshCore.status?.localNode ?? null;
  const contactShare = useMemo(() => ({ selfNode }), [selfNode]);
  const share = useContactShareMenu({ contactShare, contacts, selfPublicKey: selfKey });

  const canClear = ch.canSend && ch.messages.length > 0;
  const header = (
    <header className={threadStyles.header}>
      {isPhone && (
        <Link className={threadStyles.icon} to={base}>
          <UiIcon name="back" size={22} />
          <span className={threadStyles.srOnly}>{t('common.back')}</span>
        </Link>
      )}
      <div className={threadStyles.titles}>
        <h1 className={threadStyles.title}>{props.title}</h1>
        <p className={threadStyles.subtitle}>{props.subtitle}</p>
      </div>
      <div className={threadStyles.tools}>
        {props.tools}
        {signedIn && props.mute}
        {canClear &&
          (isPhone ? (
            <RowMenu
              label={props.menuLabel}
              items={[{ key: 'clear', label: props.clear.label, icon: 'delete', danger: true, onSelect: () => setClearOpen(true) }]}
            />
          ) : (
            <button type="button" className={`${threadStyles.button} ${styles.plain}`} onClick={() => setClearOpen(true)}>
              <UiIcon name="delete" size={16} /> {props.clear.label}
            </button>
          ))}
      </div>
    </header>
  );

  const composer =
    props.hideComposer ? null : noteText ? (
      <ReadOnlyNote kind="reason" text={noteText} />
    ) : !signedIn ? (
      <ReadOnlyNote kind="guest" />
    ) : writeReason ? (
      <ReadOnlyNote kind="reason" text={writeReason} />
    ) : gate.show ? (
      <ComposeDraftContext.Provider value={draft}>
        <Composer
          target={props.target}
          disabledReason={gate.disabledReason ?? (!ch.connected ? t('meshcore.disconnected', 'Disconnected') : undefined)}
          sends={props.sends}
          placeholder={props.placeholder}
          maxBytes={props.maxBytes}
          imageByteLimit={props.maxBytes}
          imageChannelDataSenderName={props.imageChannelDataSenderName}
          sending={sending}
          allowNewlines={false}
          buildMentionInsertion={(c) => `@[${c.longName}] `}
          onSend={(text) => {
            if (!text.trim() || sending) return;
            setSending(true);
            void ch.send(text).then((ok) => {
              setSending(false);
              if (ok) draft.set('');
            });
          }}
          canTranslate={translationSettings.canTranslate}
          translateLanguages={{ target: translationSettings.defaultOutgoingLanguage, source: translationSettings.defaultLanguage }}
          mentionCandidates={mentionCandidates}
          homoglyphEnabled={false}
          inputRef={inputRef}
          insertMenuItems={share.insertMenuItems}
        />
        {share.picker}
      </ComposeDraftContext.Provider>
    ) : null;

  const thread = props.missing ? (
    <p className={threadStyles.empty}>{t('workspace.chat.not_available')}</p>
  ) : (
    <div className={threadStyles.split}>
      <div className={threadStyles.column}>
        <MeshCoreThread
          conversationKey={`${sourceId}:${id}`}
          markedAll={{ sourceId, kind }}
          ariaLabel={props.label}
          messages={ch.messages}
          contacts={contacts}
          selfKey={selfKey}
          deviceName={deviceName}
          emptyText={props.emptyText}
          unreadAnchorMs={ch.entryLastRead}
          backlogLoading={!ch.ready}
          hasMore={ch.hasMore}
          loadingOlder={ch.loadingOlder}
          onLoadOlder={ch.loadOlder}
          reactionResolutions={meshCore.reactionResolutions}
          actionContext={actionContext}
          onAction={onAction}
          onChip={canReact ? react : undefined}
          headExtra={headExtra}
          footer={footer}
          ackLabel={kind === 'dm' ? delivery : () => null}
          translations={translatedMessages}
          translationActions={translationActions}
        />
        {props.notice}
      {composer}
      </div>
      {!isPhone && route && <RouteDetails row={route} onClose={() => setRoute(null)} />}
    </div>
  );

  return (
    <section className={threadStyles.page} data-phone={isPhone || undefined}>
      {header}
      {isPhone && props.phoneRow && <div className={styles.scopeRow}>{props.phoneRow}</div>}
      <OfflineBanner sourceId={sourceId} />
      <MeshCoreErrorBar />
      {thread}
      {isPhone && route && <RouteDetails row={route} onClose={() => setRoute(null)} />}
      {heard && (
        <HeardBySheet
          row={heard}
          requiredKeys={ch.requiredKeys}
          repeaters={repeaters}
          scope={heard.message.scopeName ?? props.scope}
          resendLeft={resendReady(heard.message) ? left(heard.message) : null}
          onResend={() => {
            const m = heard.message;
            setHeard(null);
            setResendFor(m);
          }}
          onClose={() => setHeard(null)}
        />
      )}
      {sent && <MessageDetailsModal protocol="meshcore" direction="sent" sourceId={sourceId} message={sent} onClose={() => setSent(null)} />}
      {picker && (
        <EmojiPickerSheet
          sends={actionContext.sendsTapback}
          emojis={reactionEmojiOptions(tapbackEmojis)}
          isAllowed={isReactionEmoji}
          onPick={(emoji) => react(picker, emoji)}
          onClose={() => setPicker(null)}
        />
      )}
      <ConfirmSheet
        open={!!resendFor}
        title={t('meshcore.resend.confirm_title', 'Resend message?')}
        body={
          resendFor && (
            <>
              <p>{t('meshcore.resend.confirm_body')}</p>
              <blockquote className={styles.quote}>{resendFor.text}</blockquote>
              <p>{t('meshcore.resend.remaining', { count: left(resendFor), max: RESEND_MAX })}</p>
            </>
          )
        }
        confirmLabel={t('meshcore.resend.confirm', 'Resend')}
        busy={busy}
        submitOnEnter={false}
        onConfirm={async () => {
          if (!resendFor) return;
          setBusy(true);
          try {
            await ch.resend(resendFor);
          } finally {
            setBusy(false);
            setResendFor(null);
            setNow(Date.now());
          }
        }}
        onCancel={() => setResendFor(null)}
      />
      <ConfirmSheet
        submitOnEnter={false}
        open={!!deleteFor}
        title={t('channels.delete_button_title')}
        body={t('meshcore.confirm_delete_message', 'Delete this message?')}
        confirmLabel={t('common.delete')}
        danger
        busy={busy}
        onConfirm={async () => {
          if (!deleteFor) return;
          setBusy(true);
          try {
            await ch.remove(deleteFor);
          } finally {
            setBusy(false);
            setDeleteFor(null);
          }
        }}
        onCancel={() => setDeleteFor(null)}
      />
      <ConfirmSheet
        submitOnEnter={false}
        open={clearOpen}
        title={props.clear.label}
        body={props.clear.body}
        confirmLabel={props.clear.label}
        danger
        busy={busy}
        onConfirm={async () => {
          setBusy(true);
          try {
            await ch.clear();
          } finally {
            setBusy(false);
            setClearOpen(false);
          }
        }}
        onCancel={() => setClearOpen(false)}
      />
    </section>
  );
}
