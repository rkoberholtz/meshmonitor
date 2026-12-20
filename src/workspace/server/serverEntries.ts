/**
 * The Server list (s13n0 `server_sidebar`), shared by the desktop sidebar and
 * the phone list (13-16), and the gates of s13n2:
 *
 * - Backup & maintenance: admins only, as today (#6647: every route behind it
 *   is admin-only on the server).
 * - Security & privacy: settings:read too, because today every settings viewer
 *   sees the hosted privacy documents (writers edit them); the page shows a
 *   non-admin only those.
 * - Background jobs: settings:write (s13n2).
 * - General and Integrations: admins, and settings writers too,
 *   because today a non-admin writer can change MeshCore messaging and the
 *   Reticulum cap, and sees Virtual Node replay; the pages show such a user
 *   only those rows.
 * - Map & tiles: settings:read opens it view only; writers change the tile
 *   servers, GeoJSON layers and map styles (admins also the keys).
 * - Everything else: admins only.
 *
 * The list shows only what the user can open. With the labelled menu it also
 * holds the install-wide tools (Automation Engine, Users, Audit Log) at their
 * own URLs; with the device icons they stay on the Overview.
 */
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import type { UiIconName } from '../../components/icons';
import { globalSettingsNav } from '../../components/nav/sourceNavEntries';
import { useOverviewTools } from '../overview/overviewTools';
import { useNavStyle } from '../shell/useNavStyle';

/** The list's headings, in order. */
export const SERVER_GROUPS = ['basics', 'manage', 'mesh', 'protection', 'extras'] as const;
export type ServerGroup = (typeof SERVER_GROUPS)[number];

export type ServerGate = 'read' | 'write' | 'admin';

export interface ServerEntry {
  key: string;
  group: ServerGroup;
  label: string;
  /** The page, under `/server/`. */
  path: string;
  icon: UiIconName;
  gate: ServerGate;
}

const ENTRIES: Array<Omit<ServerEntry, 'label'> & { labelKey: string }> = [
  { key: 'general', group: 'basics', labelKey: 'workspace.server.general', path: 'general', icon: 'settings', gate: 'write' },
  { key: 'devices', group: 'basics', labelKey: 'workspace.server.nav.devices', path: 'devices', icon: 'radioSignal', gate: 'admin' },
  { key: 'notification-services', group: 'basics', labelKey: 'workspace.server.nav.notification_services', path: 'notification-services', icon: 'notifications', gate: 'admin' },
  { key: 'map', group: 'mesh', labelKey: 'workspace.server.nav.map', path: 'map', icon: 'map', gate: 'read' },
  { key: 'channel-database', group: 'mesh', labelKey: 'workspace.server.nav.channel_database', path: 'channel-database', icon: 'key', gate: 'admin' },
  { key: 'background-jobs', group: 'mesh', labelKey: 'workspace.server.nav.background_jobs', path: 'background-jobs', icon: 'time', gate: 'write' },
  { key: 'security', group: 'protection', labelKey: 'workspace.server.nav.security', path: 'security', icon: 'security', gate: 'read' },
  { key: 'backup', group: 'protection', labelKey: 'workspace.server.nav.backup', path: 'backup', icon: 'server', gate: 'admin' },
  { key: 'scripts', group: 'extras', labelKey: 'workspace.server.nav.scripts', path: 'scripts', icon: 'terminal', gate: 'admin' },
  { key: 'integrations', group: 'extras', labelKey: 'workspace.server.nav.integrations', path: 'integrations', icon: 'package', gate: 'write' },
  { key: 'embed', group: 'extras', labelKey: 'workspace.server.nav.embed', path: 'embed', icon: 'code', gate: 'admin' },
  { key: 'analytics', group: 'extras', labelKey: 'workspace.server.nav.analytics', path: 'analytics', icon: 'reports', gate: 'admin' },
];

/** Today's `#settings-<x>` sections that live on a Workspace page now. */
export const SERVER_ALIASES: Record<string, string> = {
  'default-source': 'general',
  reticulum: 'general',
  'meshcore-messaging': 'general',
  'apprise-server': 'notification-services',
  maintenance: 'backup',
  system: 'backup',
  privacy: 'security',
  'public-instance': 'security',
  'remote-admin': 'security',
  'position-estimation': 'background-jobs',
  'auto-enrichment': 'background-jobs',
  'mesh-issues': 'background-jobs',
  coverage: 'background-jobs',
  solar: 'background-jobs',
  translation: 'integrations',
  elevation: 'integrations',
  'mqtt-root-directory': 'integrations',
  ducting: 'integrations',
  adsb: 'integrations',
  meshwars: 'integrations',
  'atak-cot': 'integrations',
  'virtual-node-replay': 'integrations',
};

/** Today's gates: admin; settings:write and settings:read on any source (the unscoped settings routes' union). */
export function useServerAccess() {
  const { authStatus, hasPermission } = useAuth();
  const isAdmin = authStatus?.authenticated === true && authStatus.user?.isAdmin === true;
  const canWrite = isAdmin || hasPermission('settings', 'write', { anySource: true });
  const canRead = canWrite || hasPermission('settings', 'read', { anySource: true });
  const allows = (gate: ServerGate) => (gate === 'admin' ? isAdmin : gate === 'write' ? canWrite : canRead);
  // Until the auth status answers, nothing is known to be allowed or refused.
  return { ready: !!authStatus, isAdmin, canWrite, canRead, allows };
}

/** The entries this user can open, in the list's order. */
export function useServerEntries(): ServerEntry[] {
  const { t } = useTranslation();
  const { allows } = useServerAccess();
  return ENTRIES.filter((e) => allows(e.gate)).map(({ labelKey, ...e }) => ({ ...e, label: t(labelKey) }));
}

export interface ServerLink {
  key: string;
  label: string;
  to: string;
  icon: UiIconName;
}

/** Those entries under the list's headings; a group with nothing to open is left out. */
export function useServerGroups(): Array<{ group: ServerGroup; title: string; entries: ServerLink[] }> {
  const { t } = useTranslation();
  const entries = useServerEntries();
  const { install } = useOverviewTools();
  const tools = useNavStyle() === 'menu' ? install : [];
  return SERVER_GROUPS.map((group) => ({
    group,
    title: t(`workspace.server.group.${group}`),
    entries: group === 'manage' ? tools : entries.filter((e) => e.group === group).map((e) => ({ ...e, to: `/server/${e.path}` })),
  })).filter((g) => g.entries.length > 0);
}

/** The pages of the install-wide tools, a rule's and the Classic URLs too. */
export const isInstallToolPath = (pathname: string) => /^\/((overview\/)?(automations|users)|overview\/audit)(\/|$)/.test(pathname);

/** The way back from them: the list that holds them. */
export function useInstallToolBack(): { label: string; to: string } {
  const { t } = useTranslation();
  return useNavStyle() === 'menu' ? { label: globalSettingsNav(t).label, to: '/server' } : { label: t('workspace.shell.overview'), to: '/overview' };
}
