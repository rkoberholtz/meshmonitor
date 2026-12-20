/**
 * The Workspace-native MeshCore screens (Task 7.1): a channel
 * (`/source/:id/channel/:idx`), a room (`room/:key`) and the phone Home (the
 * bare device URL below 768 px); Nodes (`nodes`) and a node's page
 * (`node/:key[/<tab>]`, Task 7.2); a contact's direct messages (`dm/:key`) and
 * the list to start one from (`dms`); the map (`map`); a remote target's settings
 * (`settings[/…]?node=<key>`, Task 7.3, through SettingsFrame); Info (`info`),
 * the packet monitor (`packets`) and Automations (`automations[/<built-in>]`,
 * Task 7.5); the Dashboard (`telemetry`, Task 8.1). Every other MeshCore view stays re-hosted (WorkspaceSource).
 *
 * One owner per screen (Ruling AD): today's MeshCoreSourcePage is not mounted
 * here. This runs today's `useMeshCore` once for the device, inside the
 * providers that page mounts for itself (Source, socket, Settings, Map), with
 * today's receive-only flag (tx-status) and read-state sync. Moving between
 * native screens keeps the one runtime. As today: without `connection:read`
 * the body is a permission note, and an error shows in a bar under the
 * status line with Dismiss.
 */
import { lazy, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../contexts/AuthContext';
import { MapProvider } from '../../contexts/MapContext';
import { SettingsProvider } from '../../contexts/SettingsContext';
import { SourceProvider } from '../../contexts/SourceContext';
import { WebSocketProvider } from '../../contexts/WebSocketContext';
import type { DashboardSource } from '../../hooks/useDashboardData';
import { useTxStatus } from '../../hooks/useTxStatus';
import { appBasename } from '../../init';
import { useMeshCore } from '../../components/MeshCore/hooks/useMeshCore';
import { isChannelPseudoKey } from '../../components/MeshCore/meshcoreUnreadStore';
import { useReadStateSync } from '../../components/MeshCore/hooks/useReadStateSync';
import MeshCoreChannelThread from './MeshCoreChannelThread';
import MeshCoreDm from './MeshCoreDm';
import MeshCoreDmInbox from './MeshCoreDmInbox';
import MeshCoreHome from './MeshCoreHome';
import MeshCoreRoom from './MeshCoreRoom';
import MeshCoreNodesTable from './MeshCoreNodesTable';
import ContactPage from './ContactPage';
import { mcKeys } from './useMeshCoreLists';
import { RuntimeContext } from './runtime';
import PhoneDeviceHeader from './PhoneDeviceHeader';
import { useIsPhone } from '../shell/useIsPhone';
import styles from './MeshCoreScreen.module.css';
import StateView from '../patterns/StateView';

/** A repeater's or room server's Settings and Console (Task 7.3), in the settings frame's parts. */
const MeshCoreSettingsFrame = lazy(() => import('./remote/MeshCoreSettingsFrame.tsx'));
/** Info, the packet monitor and Automations (Task 7.5). */
const MeshCoreInfoPage = lazy(() => import('./MeshCoreInfoPage.tsx'));
const MeshCorePacketsPage = lazy(() => import('./MeshCorePacketsPage.tsx'));
const MeshCoreAutomationsPage = lazy(() => import('./automations/MeshCoreAutomationsPage.tsx'));
/** The Dashboard (today's `telemetry` view, Task 8.1). */
const MeshCoreDashboard = lazy(() => import('./MeshCoreDashboard.tsx'));
/** The map brings Leaflet: load it when it is opened. */
const MeshCoreMapPage = lazy(() => import('./MeshCoreMapPage.tsx'));
/** Security (Task 8.5). */
const SecurityPage = lazy(() => import('../tools/SecurityPage.tsx'));

export type MeshCoreScreenKind =
  | { kind: 'home' }
  | { kind: 'channel'; idx: number }
  | { kind: 'room'; key: string }
  /** A contact's direct messages (`draft`: text to pre-fill), and the list to start one from. */
  | { kind: 'dm'; key: string; draft: string | null }
  | { kind: 'dms' }
  /** The map (`focus`: a node to centre on; `request` is new for each visit). */
  | { kind: 'map'; focus: string | null; request: string }
  | { kind: 'nodes' }
  | { kind: 'node'; key: string; tab: string }
  /** Device settings with a remote target (Task 7.3): `path` follows `/settings/`. */
  | { kind: 'settings'; path: string }
  /** Info, the packet monitor, Automations and one built-in's page (Task 7.5). */
  | { kind: 'info' }
  | { kind: 'packets' }
  | { kind: 'automations'; builtin: string | null }
  /** The Dashboard (Task 8.1). */
  | { kind: 'dashboard' }
  /** Security and Quiet nodes (Task 8.5): the Workspace Security page, MeshCore's sections. */
  | { kind: 'security'; quiet: boolean };

export interface MeshCoreScreenProps {
  sourceId: string;
  source: DashboardSource;
  screen: MeshCoreScreenKind;
}

export default function MeshCoreScreen({ sourceId, source, screen }: MeshCoreScreenProps) {
  return (
    <SourceProvider sourceId={sourceId} sourceName={source.name} sourceType={source.type}>
      <WebSocketProvider>
        <SettingsProvider baseUrl={appBasename}>
          <MapProvider>
            <Gate sourceId={sourceId} deviceName={source.name} screen={screen} />
          </MapProvider>
        </SettingsProvider>
      </WebSocketProvider>
    </SourceProvider>
  );
}

function Gate({ sourceId, deviceName, screen }: { sourceId: string; deviceName: string; screen: MeshCoreScreenKind }) {
  const { t } = useTranslation();
  const { hasPermission } = useAuth();
  const isPhone = useIsPhone();
  if (!hasPermission('connection', 'read', { sourceId })) {
    // The phone shell hides its header on these URLs: keep the device header (and its switcher) here.
    return (
      <section className={styles.page}>
        {isPhone && <PhoneDeviceHeader sourceId={sourceId} />}
        <StateView kind="noPermission" title={t('meshcore.no_permission', 'You do not have permission to view this MeshCore source.')} />
      </section>
    );
  }
  return <Runtime sourceId={sourceId} deviceName={deviceName} screen={screen} />;
}

function Runtime({ sourceId, deviceName, screen }: { sourceId: string; deviceName: string; screen: MeshCoreScreenKind }) {
  const meshCore = useMeshCore({ baseUrl: appBasename, sourceId });
  const { isTxDisabled: receiveOnly } = useTxStatus({ baseUrl: appBasename, sourceId });
  // The unread line is pinned on entry: wait for this user's read state first.
  const readReady = useReadStateSync({ sourceId });
  // The sidebar reads the same contacts; hand it the live list rather than fetch it again.
  const queryClient = useQueryClient();
  const { contacts, hasLoadedOnce } = meshCore;
  useEffect(() => {
    if (hasLoadedOnce && contacts.length > 0) queryClient.setQueryData(mcKeys.contacts(sourceId), contacts);
  }, [contacts, hasLoadedOnce, queryClient, sourceId]);

  // A direct message that arrives while a page is open may start a thread the lists beside it do not have yet.
  const lastDm = meshCore.messages.filter((m) => !!m.toPublicKey && m.messageType !== 'room_post' && !isChannelPseudoKey(m.toPublicKey) && !isChannelPseudoKey(m.fromPublicKey)).at(-1)?.id;
  const seenDm = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!hasLoadedOnce) return;
    if (seenDm.current !== undefined && lastDm !== seenDm.current) void queryClient.invalidateQueries({ queryKey: mcKeys.dmPeers(sourceId) });
    seenDm.current = lastDm ?? '';
  }, [hasLoadedOnce, lastDm, queryClient, sourceId]);

  return (
    <RuntimeContext.Provider value={{ sourceId, deviceName, meshCore, receiveOnly }}>
      {screen.kind === 'settings' ? (
        <MeshCoreSettingsFrame path={screen.path} />
      ) : screen.kind === 'info' ? (
        <MeshCoreInfoPage />
      ) : screen.kind === 'packets' ? (
        <MeshCorePacketsPage sourceId={sourceId} contacts={meshCore.contacts} />
      ) : screen.kind === 'automations' ? (
        <MeshCoreAutomationsPage builtin={screen.builtin} />
      ) : screen.kind === 'dashboard' ? (
        <MeshCoreDashboard />
      ) : screen.kind === 'security' ? (
        <SecurityPage sourceId={sourceId} deviceName={deviceName} sourceType="meshcore" deviceType={meshCore.status?.deviceType} quiet={screen.quiet} />
      ) : screen.kind === 'map' ? (
        <MeshCoreMapPage focus={screen.focus} request={screen.request} />
      ) : screen.kind === 'nodes' ? (
        <MeshCoreNodesTable />
      ) : screen.kind === 'node' ? (
        <ContactPage key={screen.key} publicKey={screen.key} tab={screen.tab} />
      ) : !readReady ? (
        <StateView kind="loading" page />
      ) : screen.kind === 'channel' ? (
        <MeshCoreChannelThread key={screen.idx} idx={screen.idx} />
      ) : screen.kind === 'dm' ? (
        <MeshCoreDm publicKey={screen.key} draft={screen.draft} />
      ) : screen.kind === 'dms' ? (
        <MeshCoreDmInbox />
      ) : screen.kind === 'room' ? (
        <MeshCoreRoom key={screen.key} roomKey={screen.key} />
      ) : (
        <MeshCoreHome />
      )}
    </RuntimeContext.Provider>
  );
}
