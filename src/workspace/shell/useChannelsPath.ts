import { useAuth } from '../../contexts/AuthContext';
import type { ResourceType } from '../../types/permission';
import { isMeshtasticFamily } from './deviceTabs';
import { lastChannel } from './lastChannel';
import type { WorkspaceSource } from './useWorkspaceSources';

/**
 * Where Channels leads: the channel last open, else the first one the viewer
 * reads, else `tab`. Other types list theirs on the device's Home. `tab` is the
 * device's own Channels address (useDeviceTab), null when the viewer has none.
 */
export function useChannelsPath(device: Pick<WorkspaceSource, 'id' | 'type'> | null | undefined, tab: string | null): string | null {
  const { hasPermission } = useAuth();
  if (!device || !tab) return null;
  const base = `/source/${encodeURIComponent(device.id)}`;
  if (!isMeshtasticFamily(device.type)) return base;
  const first = Array.from({ length: 8 }, (_, i) => i).find((i) => hasPermission(`channel_${i}` as ResourceType, 'read', { sourceId: device.id }));
  const channel = lastChannel(device.id) ?? first;
  return channel === undefined ? tab : `${base}/channel/${channel}`;
}
