/**
 * The setting rows of the Global Settings pages that settings search finds by
 * name (s13n0), mounted or not. A hit opens the page at the row's
 * `#setting-<id>` anchor; an id keeps its prefix when its row moves to another
 * page. `serverFields.test.tsx` holds this list to the rows the pages draw.
 */
import type { ServerGate } from './serverEntries';

export interface ServerField {
  id: string;
  /** The page under `/server/`. */
  page: string;
  labelKey: string;
  fallback?: string;
  gate: ServerGate;
}

export const SERVER_FIELDS: ServerField[] = [
  { id: 'general.defaultLandingPage', page: 'general', labelKey: 'settings.default_landing_page_label', fallback: 'Default Landing Page', gate: 'admin' },
  { id: 'devices.defaultMeshtasticSourceId', page: 'devices', labelKey: 'settings.default_source.title', gate: 'admin' },
  { id: 'security.pkiDmDecryptionGloballyEnabled', page: 'meshtastic', labelKey: 'settings.pki_dm.enable', fallback: 'Enable PKI direct message decryption', gate: 'admin' },
  { id: 'security.reliablePkiMode', page: 'meshtastic', labelKey: 'settings.reliable_pki.global_label', gate: 'admin' },
  { id: 'security.adminRetryAttempts', page: 'meshtastic', labelKey: 'settings.admin_retry_attempts_label', fallback: 'Admin command attempts', gate: 'admin' },
  { id: 'integrations.virtualNodeReplayEnabled', page: 'meshtastic', labelKey: 'settings.vn_replay_enabled_label', gate: 'write' },
  { id: 'integrations.virtualNodeReplayExcludeIps', page: 'meshtastic', labelKey: 'settings.vn_replay_exclude_ips_label', gate: 'write' },
  { id: 'integrations.mqttRootDirectoryRefreshEnabled', page: 'meshtastic', labelKey: 'settings.mqtt_root_directory_enabled_label', gate: 'admin' },
  { id: 'general.meshcoreChannelRetryEnabled', page: 'meshcore', labelKey: 'settings.meshcore_channel_retry_enabled', fallback: 'Auto-retry automated MeshCore channel sends', gate: 'write' },
  { id: 'general.meshcoreCliTimeoutSeconds', page: 'meshcore', labelKey: 'settings.meshcore_cli_timeout_label', fallback: 'Remote CLI reply timeout (seconds)', gate: 'write' },
  { id: 'general.meshcoreCrossSourceHopResolution', page: 'meshcore', labelKey: 'settings.meshcore_cross_source_hops_label', fallback: 'Use other sources to resolve unknown hops', gate: 'write' },
  { id: 'integrations.meshwarsEnabled', page: 'meshcore', labelKey: 'settings.meshwars.enable', gate: 'admin' },
  { id: 'integrations.meshwarsSourceId', page: 'meshcore', labelKey: 'settings.meshwars.source', gate: 'admin' },
  { id: 'general.reticulum_destinations_max', page: 'reticulum', labelKey: 'reticulum.settings.destinations_max_label', fallback: 'Destination retention cap', gate: 'write' },
  { id: 'background-jobs.telemetryRetentionDays', page: 'storage', labelKey: 'settings.telemetry_retention_days', gate: 'write' },
  { id: 'background-jobs.coverage_retention_days', page: 'storage', labelKey: 'settings.coverage_retention_days', gate: 'write' },
  { id: 'backup.messageRetentionDays', page: 'storage', labelKey: 'maintenance.message_retention', gate: 'admin' },
  { id: 'backup.tracerouteRetentionDays', page: 'storage', labelKey: 'maintenance.traceroute_retention', gate: 'admin' },
  { id: 'backup.routeSegmentRetentionDays', page: 'storage', labelKey: 'maintenance.routesegment_retention', gate: 'admin' },
  { id: 'backup.neighborInfoRetentionDays', page: 'storage', labelKey: 'maintenance.neighborinfo_retention', gate: 'admin' },
  { id: 'backup.auditLogRetentionDays', page: 'storage', labelKey: 'maintenance.auditlog_retention', gate: 'admin' },
  { id: 'backup.meshcoreCliHistoryRetentionDays', page: 'storage', labelKey: 'maintenance.meshcore_cli_history_retention', gate: 'admin' },
  { id: 'backup.maintenanceEnabled', page: 'storage', labelKey: 'maintenance.enable_auto', gate: 'admin' },
  { id: 'backup.maintenanceTime', page: 'storage', labelKey: 'maintenance.maintenance_time', gate: 'admin' },
  { id: 'integrations.cotFeedEnabled', page: 'atak', labelKey: 'settings.atak_cot_enabled_label', gate: 'admin' },
  { id: 'integrations.cotFeedPort', page: 'atak', labelKey: 'settings.atak_cot_port_label', gate: 'admin' },
];
