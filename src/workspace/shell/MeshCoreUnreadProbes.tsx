/**
 * Counts every MeshCore device's unread conversations, open or not, with the
 * same lists and markers the device's own menu uses (`useMeshCoreLists`), and
 * publishes the totals (`meshcoreUnreadTotals`). Renders nothing.
 *
 * Cost, per MeshCore device in the background: the channel counts, room stats
 * and DM list, each re-read every 15 s (server reads only; nothing is sent
 * over the radio).
 */
import { useEffect } from 'react';
import { useMeshCoreLists } from '../meshcore/useMeshCoreLists';
import { clearMeshCoreUnread, setMeshCoreUnread } from './meshcoreUnreadTotals';

interface ProbeSource {
  id: string;
  type: string;
  status: string;
}

function Probe({ sourceId, connected }: { sourceId: string; connected: boolean }) {
  const lists = useMeshCoreLists(sourceId, connected, { poll: true });
  const count = lists.unreadChannels.size + lists.unreadDms.size + lists.unread.unreadRooms.size;
  useEffect(() => setMeshCoreUnread(sourceId, count), [sourceId, count]);
  useEffect(() => () => clearMeshCoreUnread(sourceId), [sourceId]);
  return null;
}

export default function MeshCoreUnreadProbes({ sources, enabled }: { sources: readonly ProbeSource[]; enabled: boolean }) {
  if (!enabled) return null;
  return (
    <>
      {sources
        .filter((s) => s.type === 'meshcore' && s.status !== 'disabled')
        .map((s) => (
          <Probe key={s.id} sourceId={s.id} connected={s.status === 'connected'} />
        ))}
    </>
  );
}
