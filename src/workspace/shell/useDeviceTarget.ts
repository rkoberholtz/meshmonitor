/**
 * Where a device row leads. From an all-devices page it opens the same page on
 * that device where the device has one (the Overview map to the device's map,
 * Messages to its channels, Telemetry and Dashboard to its dashboard), and
 * otherwise the device; elsewhere it follows deviceSquarePath. Shared by the
 * device switcher, the Overview menu and the phone Overview.
 */
import { useLocation } from 'react-router-dom';
import { deviceSquarePath, useDeviceTab } from './deviceTabs';
import { useIsPhone } from './useIsPhone';

/**
 * The device entry (a `TOOL_TABS` key) each all-devices page matches, or null.
 * On a phone `/overview` is the Overview Home, not the map.
 */
export function overviewDeviceKey(pathname: string, phone = false): string | null {
  const path = pathname.replace(/(.)\/$/, '$1');
  if (path === '/overview/map' || (!phone && /^\/(overview)?$/.test(path))) return 'map';
  if (/^\/(overview|unified)\/messages(\/|$)/.test(path)) return 'channels';
  if (/^\/(overview|unified)\/telemetry(\/|$)/.test(path) || /^\/overview\/dashboard(\/|$)/.test(path)) return 'dashboard';
  return null;
}

export function useDeviceTarget(target: { id: string; type: string }, current?: { type: string }): string {
  const { pathname } = useLocation();
  const tab = useDeviceTab(target);
  const key = overviewDeviceKey(pathname, useIsPhone());
  return (key && tab(key)) || deviceSquarePath(pathname, current, target);
}
