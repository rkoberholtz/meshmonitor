/**
 * How the Workspace's navigation looks: `icons` (the device rail and
 * one sidebar, the default) or `menu` (a labelled main menu, with a list
 * beside it only where a page has one; slim at 768–1023 px). On the phone `menu` is the page tabs
 * (PageTabBar) in place of Home, DMs, Activity and You. The viewer's own choice, from
 * You › Layout, saved as the `workspace.navigation` preference.
 *
 * The last known choice is mirrored per browser, so a reload does not draw
 * the rail first and then swap it for the menu.
 */
import { useEffect, useState } from 'react';
import { useUserPreferences } from '../prefs/useUserPreferences';

export type NavStyle = 'icons' | 'menu';
export const NAV_STYLE_KEY = 'workspace.navigation';
const MIRROR_KEY = 'mm.workspace.navigation';

export const asNavStyle = (value: unknown): NavStyle => (value === 'menu' ? 'menu' : 'icons');

function readMirror(): NavStyle {
  try {
    return asNavStyle(window.localStorage.getItem(MIRROR_KEY));
  } catch {
    return 'icons';
  }
}

export function useNavStyle(): NavStyle {
  const { prefs, isSuccess } = useUserPreferences();
  const [mirror] = useState(readMirror);
  const style = isSuccess ? asNavStyle(prefs[NAV_STYLE_KEY]) : mirror;
  useEffect(() => {
    if (!isSuccess) return;
    try {
      window.localStorage.setItem(MIRROR_KEY, style);
    } catch {
      // Storage blocked (private mode): the next load starts with the rail.
    }
  }, [isSuccess, style]);
  return style;
}
