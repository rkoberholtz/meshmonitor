/**
 * Each MeshCore device's unread conversations (channels, DMs and rooms with
 * something past their last-read marker), for the device switcher and the
 * device list. MeshCore's read markers live in the browser, so the server
 * cannot count them: `MeshCoreUnreadProbes` counts each device in the page and
 * writes the totals here, and `useWorkspaceSources` reads them.
 */
import { useSyncExternalStore } from 'react';

let totals: ReadonlyMap<string, number> = new Map();
const listeners = new Set<() => void>();

function publish(next: Map<string, number>) {
  totals = next;
  for (const listener of listeners) listener();
}

export function setMeshCoreUnread(sourceId: string, count: number): void {
  if ((totals.get(sourceId) ?? 0) === count && (count === 0 || totals.has(sourceId))) return;
  const next = new Map(totals);
  if (count > 0) next.set(sourceId, count);
  else next.delete(sourceId);
  publish(next);
}

export function clearMeshCoreUnread(sourceId: string): void {
  if (!totals.has(sourceId)) return;
  const next = new Map(totals);
  next.delete(sourceId);
  publish(next);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useMeshCoreUnreadTotals(): ReadonlyMap<string, number> {
  return useSyncExternalStore(subscribe, () => totals, () => totals);
}

/** Tests: start from nothing. */
export function resetMeshCoreUnreadForTests(): void {
  publish(new Map());
}
