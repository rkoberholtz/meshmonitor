/**
 * The columns a packet monitor's viewer picked, kept in this browser. Shared
 * by the Meshtastic and MeshCore monitors, each under its own key.
 */
import { useState } from 'react';

export function useSavedColumns<T extends string>(
  key: string,
  options: ReadonlyArray<{ id: T }>,
  defaults: T[],
): [T[], (next: string[]) => void] {
  const known = new Set<string>(options.map((c) => c.id));
  const [columns, setColumns] = useState<T[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as unknown;
      if (Array.isArray(saved)) {
        const valid = saved.filter((id): id is T => typeof id === 'string' && known.has(id));
        if (valid.length) return valid;
      }
    } catch {
      // Storage blocked or bad JSON: the defaults.
    }
    return defaults;
  });
  const set = (next: string[]) => {
    const valid = next.filter((id): id is T => known.has(id));
    setColumns(valid);
    try {
      localStorage.setItem(key, JSON.stringify(valid));
    } catch {
      // Not kept; this visit still shows them.
    }
  };
  return [columns, set];
}
