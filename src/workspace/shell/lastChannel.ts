/**
 * The channel last open on each device, in this browser: where the phone's
 * Channels tab leads (PageTabBar).
 */
const KEY = 'mm.workspace.lastChannel';

function read(): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function lastChannel(sourceId: string): number | null {
  const id = new Map(Object.entries(read())).get(sourceId);
  return typeof id === 'number' && Number.isInteger(id) && id >= 0 ? id : null;
}

/** null forgets the device's channel (it can no longer be read). */
export function rememberChannel(sourceId: string, channel: number | null): void {
  const all = new Map(Object.entries(read()));
  if (channel === null) all.delete(sourceId);
  else all.set(sourceId, channel);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(all)));
  } catch {
    // Storage blocked (private mode): the tab opens the first channel.
  }
}
