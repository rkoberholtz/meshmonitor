/**
 * What a device's settings list shows beside its categories: how many radio
 * edits each one holds in the save queue, and which modules are on.
 * The frame that owns the device's configuration publishes here; the settings
 * list reads it, because the desktop sidebar is drawn by the shell outside that
 * frame. In memory only, like remoteTargetStore.
 */
import { useSyncExternalStore } from 'react';

type Facts<V> = ReadonlyMap<string, V>;

function createStore<V>() {
  const none: Facts<V> = new Map();
  const bySource = new Map<string, Facts<V>>();
  const listeners = new Set<() => void>();
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  };
  return {
    set(sourceId: string, next: Facts<V>): void {
      const prev = bySource.get(sourceId) ?? none;
      // Same facts, same Map: useSyncExternalStore re-renders (and would loop) on a new reference.
      if (prev.size === next.size && [...next].every(([id, v]) => prev.get(id) === v)) return;
      if (next.size === 0) bySource.delete(sourceId);
      else bySource.set(sourceId, next);
      for (const l of listeners) l();
    },
    use: (sourceId: string): Facts<V> => useSyncExternalStore(subscribe, () => bySource.get(sourceId) ?? none),
  };
}

const edits = createStore<number>();
const modules = createStore<boolean>();

/** Queued radio edits per category id. */
export const setCategoryEdits = edits.set;
export const useCategoryEdits = edits.use;

/** On/Off per module this firmware has; a module without an enable flag, or a configuration not read yet, is absent. */
export const setModuleStates = modules.set;
export const useModuleStates = modules.use;
