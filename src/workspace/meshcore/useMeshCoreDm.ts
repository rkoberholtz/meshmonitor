/**
 * One contact's direct messages for the Workspace conversation: today's
 * MeshCoreDirectMessagesView behaviour for the open contact, with the same
 * requests and guards.
 *
 * - The backlog (`messages/dm/:key`, 200 then older pages of 100, #6186),
 *   merged with the live pool (live copy wins, heard-by merged) in today's
 *   order. A stale page never lands.
 * - Unread: the last-read mark pinned on entry (the unread line), then the
 *   conversation marked read up to its newest message.
 * - Required repeaters (`/api/settings`), for the heard-by box and resends (#6194).
 * - Delete, resend and clear patch the backlog too.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../contexts/AuthContext';
import apiService from '../../services/api';
import type { MeshCoreMessage } from '../../components/MeshCore/hooks/useMeshCore';
import { isChannelPseudoKey, loadDmLastRead, markDmRead, peerKeysMatch } from '../../components/MeshCore/meshcoreUnreadStore';
import { compareMeshCoreMessages } from '../../components/MeshCore/messageOrder';
import { mergeMeshCoreHeardBy, readRequiredRepeaters } from '../../utils/meshcoreHeardBy';
import { meshcoreReceiptTimeMs } from '../../utils/meshcoreMessageTime';
import type { ConversationState } from './MeshCoreConversation';
import { mcKeys } from './meshcoreQueries';
import { useMeshCoreRuntime } from './runtime';

const PAGE_FIRST = 200;
const PAGE_OLDER = 100;

/** A direct message between this radio and `peer` (today's filter): no room post, no channel message. */
export function isDmWith(m: MeshCoreMessage, peer: string, selfKey: string | undefined): boolean {
  if (!m.toPublicKey || m.messageType === 'room_post') return false;
  if (isChannelPseudoKey(m.toPublicKey) || isChannelPseudoKey(m.fromPublicKey)) return false;
  if (selfKey && peerKeysMatch(m.fromPublicKey, selfKey)) return peerKeysMatch(m.toPublicKey, peer);
  if (selfKey && peerKeysMatch(m.toPublicKey, selfKey)) return peerKeysMatch(m.fromPublicKey, peer);
  return peerKeysMatch(m.fromPublicKey, peer) || peerKeysMatch(m.toPublicKey, peer);
}

/** `peer`: the contact's full key where one is known. */
export function useMeshCoreDm(peer: string): ConversationState {
  const { sourceId, meshCore } = useMeshCoreRuntime();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const { messages, status, actions } = meshCore;
  const { fetchDmMessages } = actions;
  const connected = status?.connected ?? false;
  const selfKey = status?.localNode?.publicKey;
  const canSend = hasPermission('messages', 'write', { sourceId });

  const [history, setHistory] = useState<MeshCoreMessage[]>([]);
  const [historyFor, setHistoryFor] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const activeRef = useRef(peer);
  const historyRef = useRef(history);
  historyRef.current = history;
  useEffect(() => {
    let cancelled = false;
    activeRef.current = peer;
    setMore(false);
    setLoadingOlder(false);
    void fetchDmMessages(peer, { offset: 0, limit: PAGE_FIRST }).then((page) => {
      if (cancelled) return;
      setHistory(page.messages);
      setMore(page.hasMore);
      setHistoryFor(`${sourceId}:${peer}`);
    });
    return () => {
      cancelled = true;
    };
  }, [sourceId, peer, fetchDmMessages, connected]);

  const loadOlder = useCallback(() => {
    if (loadingOlder || !more) return;
    setLoadingOlder(true);
    void fetchDmMessages(peer, { offset: historyRef.current.length, limit: PAGE_OLDER })
      .then((page) => {
        if (activeRef.current !== peer) return;
        setHistory((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          return [...page.messages.filter((m) => !seen.has(m.id)), ...prev];
        });
        setMore(page.hasMore && page.messages.length > 0);
      })
      .finally(() => {
        if (activeRef.current === peer) setLoadingOlder(false);
      });
  }, [fetchDmMessages, peer, more, loadingOlder]);

  const ready = historyFor === `${sourceId}:${peer}`;
  const merged = useMemo(() => {
    const byId = new Map<string, MeshCoreMessage>();
    const add = (m: MeshCoreMessage) => {
      const heardBy = mergeMeshCoreHeardBy(byId.get(m.id)?.heardBy, m.heardBy);
      byId.set(m.id, heardBy?.length ? { ...m, heardBy } : m);
    };
    if (ready) history.forEach(add);
    for (const m of messages) if (isDmWith(m, peer, selfKey)) add(m);
    return [...byId.values()].sort(compareMeshCoreMessages);
  }, [history, ready, messages, peer, selfKey]);

  // The unread line: the mark as it was on entry, pinned per conversation (#4607).
  const [entryLastRead, setEntryLastRead] = useState<number | null>(null);
  useEffect(() => {
    setEntryLastRead(loadDmLastRead(sourceId)[peer] ?? 0);
  }, [sourceId, peer]);
  const newest = merged.reduce((max, m) => Math.max(max, meshcoreReceiptTimeMs(m)), 0);
  useEffect(() => {
    if (ready) markDmRead(sourceId, peer, newest || Date.now());
  }, [ready, sourceId, peer, newest]);

  const { data: required } = useQuery({
    queryKey: ['workspace', 'meshcore', 'required-repeaters', sourceId],
    queryFn: async () => readRequiredRepeaters(await apiService.get<Record<string, unknown>>(`/api/settings?sourceId=${encodeURIComponent(sourceId)}`)),
  });

  // The list beside the page holds the threads the server knows: a first message or a clear changes them.
  const refreshPeers = useCallback(() => void queryClient.invalidateQueries({ queryKey: mcKeys.dmPeers(sourceId) }), [queryClient, sourceId]);
  const send = useCallback(
    async (text: string) => {
      const ok = await actions.sendMessage(text, peer);
      if (ok) refreshPeers();
      return ok;
    },
    [actions, peer, refreshPeers],
  );
  const remove = useCallback(
    async (m: MeshCoreMessage) => {
      const ok = await actions.deleteMessage(m.id);
      if (ok) setHistory((prev) => prev.filter((x) => x.id !== m.id));
      return ok;
    },
    [actions],
  );
  const resend = useCallback(
    async (m: MeshCoreMessage) => {
      const state = await actions.resendMessage(m.id);
      if (state) setHistory((prev) => prev.map((x) => (x.id === m.id ? { ...x, ...state } : x)));
      return state;
    },
    [actions],
  );
  const clear = useCallback(async () => {
    const ok = await actions.clearConversation(peer);
    if (ok) {
      setHistory([]);
      setMore(false);
      refreshPeers();
    }
    return ok;
  }, [actions, peer, refreshPeers]);

  return {
    messages: merged,
    ready,
    hasMore: ready && more,
    loadingOlder,
    loadOlder,
    entryLastRead,
    requiredKeys: required?.keys ?? [],
    requiredMode: required?.mode ?? 'any',
    canSend,
    connected,
    send,
    remove,
    resend,
    clear,
  };
}
