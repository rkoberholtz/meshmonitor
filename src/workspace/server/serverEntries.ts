/**
 * The Server list (s13n0 `server_sidebar`), shared by the desktop sidebar and
 * the phone list (13-16), and the gates of s13n2:
 *
 * - Privacy & public access: settings:read too, because today every settings
 *   viewer sees the hosted privacy documents (writers edit them).
 * - Map & tiles: settings:read opens it view only; writers change the tile
 *   servers, GeoJSON layers and map styles (admins also the keys).
 * - Meshtastic, MeshCore, Reticulum, Map data, Mesh health and Storage &
 *   cleanup: settings:write, because today a non-admin writer changes or sees
 *   rows of theirs; the pages show such a user only those rows.
 * - Everything else: admins only (Backups since #6647: every route behind it
 *   is admin-only on the server).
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

/** The list's headings, in order: each page sits under what it is about, not how it works. */
export const SERVER_GROUPS = ['basics', 'networks', 'map', 'automation', 'access', 'data', 'services'] as const;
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
  { key: 'general', group: 'basics', labelKey: 'workspace.server.general', path: 'general', icon: 'settings', gate: 'admin' },
  { key: 'devices', group: 'basics', labelKey: 'workspace.server.nav.devices', path: 'devices', icon: 'radioSignal', gate: 'admin' },
  { key: 'notification-services', group: 'basics', labelKey: 'workspace.server.nav.notification_services', path: 'notification-services', icon: 'notifications', gate: 'admin' },
  { key: 'meshtastic', group: 'networks', labelKey: 'workspace.server.nav.meshtastic', path: 'meshtastic', icon: 'radioSignal', gate: 'write' },
  { key: 'meshcore', group: 'networks', labelKey: 'workspace.server.nav.meshcore', path: 'meshcore', icon: 'radio', gate: 'write' },
  { key: 'reticulum', group: 'networks', labelKey: 'workspace.server.nav.reticulum', path: 'reticulum', icon: 'network', gate: 'write' },
  { key: 'channel-database', group: 'networks', labelKey: 'workspace.server.nav.channel_database', path: 'channel-database', icon: 'key', gate: 'admin' },
  { key: 'map', group: 'map', labelKey: 'workspace.server.nav.map', path: 'map', icon: 'map', gate: 'read' },
  { key: 'map-data', group: 'map', labelKey: 'workspace.server.nav.map_data', path: 'map-data', icon: 'globe', gate: 'write' },
  { key: 'mesh-health', group: 'map', labelKey: 'workspace.server.nav.mesh_health', path: 'mesh-health', icon: 'activity', gate: 'write' },
  { key: 'scripts', group: 'automation', labelKey: 'workspace.server.nav.scripts', path: 'scripts', icon: 'terminal', gate: 'admin' },
  { key: 'privacy', group: 'access', labelKey: 'workspace.server.nav.privacy', path: 'privacy', icon: 'security', gate: 'read' },
  { key: 'embed', group: 'access', labelKey: 'workspace.server.nav.embed', path: 'embed', icon: 'code', gate: 'admin' },
  { key: 'analytics', group: 'access', labelKey: 'workspace.server.nav.analytics', path: 'analytics', icon: 'reports', gate: 'admin' },
  { key: 'storage', group: 'data', labelKey: 'workspace.server.nav.storage', path: 'storage', icon: 'database', gate: 'write' },
  { key: 'backup', group: 'data', labelKey: 'workspace.server.nav.backup', path: 'backup', icon: 'server', gate: 'admin' },
  { key: 'translation', group: 'services', labelKey: 'workspace.server.nav.translation', path: 'translation', icon: 'translate', gate: 'admin' },
  { key: 'atak', group: 'services', labelKey: 'workspace.server.nav.atak', path: 'atak', icon: 'map', gate: 'admin' },
];

/** The label of the page at `/server/<path>`. */
export const serverPageLabelKey = (path: string) => ENTRIES.find((e) => e.path === path)?.labelKey ?? 'nav.global_settings';

/** The install-wide tools (useOverviewTools) and the heading each sits under, before the pages. */
const TOOL_GROUPS: Record<string, ServerGroup> = { automations: 'automation', users: 'access', audit: 'access' };

/** Today's `#settings-<x>` sections, and earlier Workspace pages, that live on another page now. */
export const SERVER_ALIASES: Record<string, string> = {
  'default-source': 'devices',
  'meshcore-messaging': 'meshcore',
  'apprise-server': 'notification-services',
  maintenance: 'storage',
  system: 'backup',
  'public-instance': 'privacy',
  'remote-admin': 'meshtastic',
  'position-estimation': 'map-data',
  'auto-enrichment': 'mesh-health',
  'mesh-issues': 'mesh-health',
  coverage: 'storage',
  solar: 'map-data',
  elevation: 'map-data',
  'mqtt-root-directory': 'meshtastic',
  ducting: 'map-data',
  adsb: 'map-data',
  meshwars: 'meshcore',
  'atak-cot': 'atak',
  'virtual-node-replay': 'meshtastic',
  security: 'privacy',
  'background-jobs': 'mesh-health',
  'background-jobs/solar': 'map-data',
  'backup/retention': 'storage',
  integrations: 'translation',
  'integrations/adsb': 'map-data',
  'integrations/elevation': 'map-data',
  'integrations/meshwars': 'meshcore',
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
    entries: [
      ...tools.filter((tool) => TOOL_GROUPS[tool.key] === group),
      ...entries.filter((e) => e.group === group).map((e) => ({ ...e, to: `/server/${e.path}` })),
    ],
  })).filter((g) => g.entries.length > 0);
}

/** The pages of the install-wide tools, a rule's and the Classic URLs too. */
export const isInstallToolPath = (pathname: string) => /^\/((overview\/)?(automations|users)|overview\/audit)(\/|$)/.test(pathname);

/** The way back from them: the list that holds them. */
export function useInstallToolBack(): { label: string; to: string } {
  const { t } = useTranslation();
  return useNavStyle() === 'menu' ? { label: globalSettingsNav(t).label, to: '/server' } : { label: t('workspace.shell.overview'), to: '/overview' };
}
