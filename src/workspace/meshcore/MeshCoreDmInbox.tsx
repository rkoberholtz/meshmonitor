/**
 * "Message a node" on a MeshCore device (`/source/:id/dms`) in the Meshtastic
 * inbox's layout (DmInbox): the contacts that can receive direct messages,
 * today's search (name, key and message text), conversation filter and sort,
 * favourites first, and Mark All Read. Repeaters and room servers are not
 * here: a repeater cannot receive a direct message and a room has its own
 * page; both are in Nodes. Nothing here sends on the mesh.
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import { DmFilterSelect } from '../../components/messages/DmFilterSelect';
import { HiddenMessageText } from '../../components/messages/HiddenMessageText';
import { MarkAllReadButton } from '../../components/messages/MarkAllReadButton';
import { NodeSortControls } from '../../components/nodes/NodeSortControls';
import { canonicalizePeerKey, isChannelPseudoKey, loadDmLastRead, markManyRead, peerKeysMatch } from '../../components/MeshCore/meshcoreUnreadStore';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import { useHiddenMeshCoreKeys, useMeshCoreIgnoredNodes } from '../../hooks/useMeshCoreFilters';
import { usePersistedListSort } from '../../hooks/usePersistedListSort';
import type { DmFilter } from '../../types/ui';
import { formatRelativeTime } from '../../utils/datetime';
import { passesDmFilter } from '../../utils/dmListFilter';
import { getMeshCoreMessageContentMatchKeys } from '../../utils/messageContentFilter';
import { formatMessagePreview } from '../../utils/messagePreview';
import { meshcoreLastHeardMs } from '../../utils/meshcoreAge';
import { meshcoreReceiptTimeMs } from '../../utils/meshcoreMessageTime';
import { isPublicHiddenText } from '../../utils/publicInstanceMode';
import { isHeardRecently } from '../chat/channelLabel';
import StateView from '../patterns/StateView';
import { useIsPhone } from '../shell/useIsPhone';
import MeshCoreErrorBar from './MeshCoreErrorBar';
import { announceMarkedAll } from './markedAllSignal';
import { shortMark } from './meshcoreLabels';
import { useMeshCoreRuntime } from './runtime';
import { useMeshCoreLists } from './useMeshCoreLists';
import threadStyles from '../chat/ChannelThread.module.css';
import styles from '../chat/DmInbox.module.css';

type SortField = 'name' | 'lastMessage' | 'publicKey';
const SORT_FIELDS: readonly SortField[] = ['lastMessage', 'name', 'publicKey'];
const FILTERS: readonly DmFilter[] = ['all', 'unread', 'recent', 'favorites', 'withPosition'];

export default function MeshCoreDmInbox() {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const { authStatus } = useAuth();
  const { timeFormat, dateFormat } = useSettings();
  const { sourceId, deviceName, meshCore } = useMeshCoreRuntime();
  const { contacts, nodes, messages, status, hasLoadedOnce } = meshCore;
  const selfKey = status?.localNode?.publicKey;
  const lists = useMeshCoreLists(sourceId, status?.connected ?? false);
  const ignored = useMeshCoreIgnoredNodes(sourceId);
  const hidden = useHiddenMeshCoreKeys(ignored.data);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<DmFilter>('all');
  const sort = usePersistedListSort<SortField>('meshcoreDmSort', SORT_FIELDS, { field: 'lastMessage', direction: 'desc' });

  // The newest direct message per contact: the server's threads for the time, the live pool for the text.
  const latest = useMemo(() => {
    const out = new Map<string, { time: number; text?: string; mine?: boolean }>();
    for (const m of messages) {
      if (!m.toPublicKey || m.messageType === 'room_post' || m.reactionEmoji) continue;
      if (isChannelPseudoKey(m.toPublicKey) || isChannelPseudoKey(m.fromPublicKey)) continue;
      const mine = !!selfKey && peerKeysMatch(m.fromPublicKey, selfKey);
      const peer = canonicalizePeerKey(mine ? m.toPublicKey : m.fromPublicKey, contacts);
      const time = meshcoreReceiptTimeMs(m);
      if (time > (out.get(peer)?.time ?? 0)) out.set(peer, { time, text: m.text, mine });
    }
    for (const p of lists.dmPeers) {
      const peer = canonicalizePeerKey(p.publicKey, contacts);
      if (p.lastMessageAt > (out.get(peer)?.time ?? 0)) out.set(peer, { time: p.lastMessageAt });
    }
    return out;
  }, [messages, contacts, selfKey, lists.dmPeers]);

  const favourites = useMemo(() => new Set(nodes.filter((n) => n.isFavorite).map((n) => n.publicKey)), [nodes]);
  const contentMatches = useMemo(
    () => getMeshCoreMessageContentMatchKeys(messages, query, { canonicalize: (key) => canonicalizePeerKey(key, contacts), isChannelKey: isChannelPseudoKey }),
    [messages, query, contacts],
  );
  const rows = useMemo(() => {
    const byKey = new Map(contacts.map((c) => [c.publicKey, c]));
    // Repeaters (2) and room servers (3) are not people to message; a thread with one stays reachable.
    const keys = new Set([...latest.keys(), ...contacts.filter((c) => c.advType !== 2 && c.advType !== 3).map((c) => c.publicKey)]);
    const q = query.trim().toLowerCase();
    const dir = sort.direction === 'asc' ? 1 : -1;
    return [...keys]
      .filter((key) => key && !(selfKey && peerKeysMatch(key, selfKey)) && !hidden.has(key.toLowerCase()) && byKey.get(key)?.advType !== 3)
      .map((key) => {
        const c = byKey.get(key);
        const last = latest.get(key);
        return {
          key,
          name: c?.advName || c?.name || `${key.slice(0, 8)}…`,
          heard: c ? meshcoreLastHeardMs(c) : null,
          favourite: favourites.has(key),
          unread: lists.unreadDms.has(key),
          muted: lists.isDMMuted(key),
          hasPosition: typeof c?.latitude === 'number' && typeof c?.longitude === 'number',
          time: last?.time ?? 0,
          last,
        };
      })
      .filter((r) => !q || r.name.toLowerCase().includes(q) || r.key.toLowerCase().includes(q) || contentMatches.has(r.key))
      .filter((r) => filter === 'all' || passesDmFilter({ unread: r.unread, lastMessageTime: r.time, isFavorite: r.favourite, hasPosition: r.hasPosition, isInfrastructure: false }, filter))
      .sort((a, b) => {
        if (a.favourite !== b.favourite) return a.favourite ? -1 : 1;
        if (sort.field === 'name') return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) * dir;
        if (sort.field === 'publicKey') return a.key.toLowerCase().localeCompare(b.key.toLowerCase()) * dir;
        return (a.time - b.time) * dir || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      });
  }, [contacts, latest, favourites, contentMatches, query, filter, sort.field, sort.direction, selfKey, hidden, lists]);

  const lastRead = loadDmLastRead(sourceId);
  const unreadEntries = lists.dmPeers
    .filter((p) => p.lastMessageAt > (lastRead[p.publicKey] ?? 0))
    .map((p) => ({ kind: 'meshcore_dm' as const, key: p.publicKey, ts: p.lastMessageAt }));

  return (
    <div className={threadStyles.page} data-phone={isPhone || undefined}>
      <header className={threadStyles.header}>
        <div className={threadStyles.titles}>
          <h1 className={threadStyles.title}>{t('workspace.shell.direct_messages')}</h1>
          <p className={threadStyles.subtitle}>{deviceName}</p>
        </div>
      </header>
      <MeshCoreErrorBar />
      {!lists.canMessages ? (
        <StateView kind="noPermission" title={t('workspace.node_menu.needs', { permission: 'messages:read' })} />
      ) : (
        <>
          <div className={styles.controls}>
            <label className={styles.search}>
              <UiIcon name="search" size={18} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('meshcore.search_contacts')}
                aria-label={t('meshcore.search_contacts')}
              />
            </label>
            <div className={styles.row2}>
              <DmFilterSelect value={filter} onChange={setFilter} options={FILTERS} />
              <NodeSortControls<SortField>
                bare
                value={sort.field}
                direction={sort.direction}
                options={[
                  { value: 'lastMessage', label: t('meshcore.sort_last_message', 'Last message') },
                  { value: 'name', label: t('meshcore.sort_name', 'Name') },
                  { value: 'publicKey', label: t('meshcore.sort_public_key', 'Public key') },
                ]}
                onChange={sort.setField}
                onToggleDirection={sort.toggleDirection}
                ariaLabel={t('meshcore.sort_by', 'Sort by')}
              />
              {authStatus?.authenticated === true && (
                <MarkAllReadButton
                  className={styles.markAll}
                  label={t('messages.mark_all_read_button')}
                  title={t('messages.mark_all_read_title')}
                  unreadCount={unreadEntries.length}
                  onMarkAll={() => {
                    markManyRead(sourceId, unreadEntries);
                    announceMarkedAll(sourceId, 'dm');
                  }}
                />
              )}
            </div>
          </div>
          {rows.length > 0 ? (
            <ul className={styles.list} aria-label={t('workspace.shell.direct_messages')}>
              {rows.map((r) => (
                <li key={r.key} className={`${styles.item} ${styles.lazy}`}>
                  <Link to={`/source/${encodeURIComponent(sourceId)}/dm/${encodeURIComponent(r.key)}`} className={`${styles.link} ${r.unread ? styles.unread : ''}`}>
                    <span className={styles.avatar} aria-hidden="true">
                      {shortMark(r.name)}
                      <span className={styles.presence} data-presence={isHeardRecently((r.heard ?? 0) / 1000) ? 'online' : 'offline'} />
                    </span>
                    <span className={styles.text}>
                      <span className={styles.line}>
                        <span className={styles.name}>{r.name}</span>
                        {r.favourite && <span role="img" aria-label={t('meshcore.favorite.is_favorite', 'Favorite')}><UiIcon name="favorite" size={14} /></span>}
                        {r.muted && <UiIcon name="muted" size={14} />}
                        {r.time > 0 && <span className={styles.time}>{formatRelativeTime(r.time, timeFormat, dateFormat)}</span>}
                      </span>
                      <span className={styles.line}>
                        <span className={styles.preview}>
                          {!r.last
                            ? t('messages.no_messages_preview')
                            : r.last.text === undefined
                              ? ''
                              : isPublicHiddenText(r.last.text)
                                ? <HiddenMessageText />
                                : r.last.mine
                                  ? t('workspace.dms.you_prefix', { text: formatMessagePreview(r.last.text) })
                                  : formatMessagePreview(r.last.text)}
                        </span>
                        {r.unread && <span className={styles.unreadDot} role="img" aria-label={t('workspace.meshcore.unread_dm')} />}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : !hasLoadedOnce ? (
            <StateView kind="loading" />
          ) : (
            <p className={threadStyles.empty}>{query || filter !== 'all' ? t('workspace.dms.no_match') : t('meshcore.no_contacts', 'No contacts yet')}</p>
          )}
        </>
      )}
    </div>
  );
}
