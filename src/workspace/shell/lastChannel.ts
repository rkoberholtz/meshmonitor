/**
 * The channel last open on each device, in this browser: where the phone's
 * Channels tab leads (PageTabBar), and the main menu's Channels and Rooms on a
 * MeshCore device (MeshCoreItems).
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

const ROOM_KEY = 'mm.workspace.lastRoom';

function readRooms(): Map<string, unknown> {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(ROOM_KEY) ?? '{}');
    return new Map(value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value) : []);
  } catch {
    return new Map();
  }
}

/** The MeshCore room server last open on a device. */
export function lastRoom(sourceId: string): string | null {
  const key = readRooms().get(sourceId);
  return typeof key === 'string' && key ? key : null;
}

export function rememberRoom(sourceId: string, room: string): void {
  try {
    window.localStorage.setItem(ROOM_KEY, JSON.stringify(Object.fromEntries(readRooms().set(sourceId, room))));
  } catch {
    // Storage blocked (private mode): Rooms opens the first room.
  }
}
