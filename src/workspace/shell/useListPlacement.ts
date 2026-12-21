/**
 * Where the labelled menu puts the open page's list (Channels, Messages,
 * Rooms): `menu`, under its entry (the default), or `column`, beside the
 * menu. The viewer's own choice, saved as the `workspace.lists` preference
 * and mirrored per browser so a reload does not draw one and then swap it.
 * Below COLUMN_QUERY's width there is no room for the column: the list is in
 * the menu whatever was chosen.
 */
import { useCallback, useEffect, useState } from 'react';
import { useMediaQuery } from '../../hooks/useIsMobileViewport';
import { useUserPreferences } from '../prefs/useUserPreferences';

export type ListPlacement = 'menu' | 'column';

export const LISTS_KEY = 'workspace.lists';
const MIRROR_KEY = 'mm.workspace.lists';
export const COLUMN_QUERY = '(min-width: 1100px)';

const asPlacement = (value: unknown): ListPlacement => (value === 'column' ? 'column' : 'menu');

function readMirror(): ListPlacement {
  try {
    return asPlacement(window.localStorage.getItem(MIRROR_KEY));
  } catch {
    return 'menu';
  }
}

export function useListPlacement(): {
  /** The choice as it applies at this width. */
  placement: ListPlacement;
  /** The window is wide enough to offer the column. */
  canColumn: boolean;
  setPlacement(p: ListPlacement): void;
} {
  const { prefs, isSuccess, setPref } = useUserPreferences();
  const [mirror, setMirror] = useState(readMirror);
  const chosen = isSuccess ? asPlacement(prefs[LISTS_KEY]) : mirror;
  const canColumn = useMediaQuery(COLUMN_QUERY);
  useEffect(() => {
    if (!isSuccess) return;
    try {
      window.localStorage.setItem(MIRROR_KEY, chosen);
    } catch {
      // Storage blocked (private mode): the next load starts in the menu.
    }
  }, [isSuccess, chosen]);
  const setPlacement = useCallback(
    (p: ListPlacement) => {
      setMirror(p);
      try {
        window.localStorage.setItem(MIRROR_KEY, p);
      } catch {
        // As above.
      }
      void setPref(LISTS_KEY, p);
    },
    [setPref],
  );
  return { placement: canColumn ? chosen : 'menu', canColumn, setPlacement };
}
