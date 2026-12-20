/**
 * `/server/*` (Tasks 6.4–6.6). The Workspace's own page for every category;
 * today's section ids redirect to the page that holds them now, so settings
 * search and old links keep working. Devices (6.6) opens Add device from
 * `?add=1` (the rail's and the switcher's "+"). Nothing under `/server`
 * re-hosts a Classic page.
 *
 * `/server` itself is the Server list on phone (13-16); on desktop it opens
 * General, else the first category the user can open.
 */
import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import StateView from '../patterns/StateView';
import { useIsPhone } from '../shell/useIsPhone';
import { ServerList } from './ServerSidebar';
import { SERVER_ALIASES, useServerAccess, useServerGroups } from './serverEntries';

const GeneralPage = lazy(() => import('./GeneralPage.tsx'));
const NotificationServicesPage = lazy(() => import('./NotificationServicesPage.tsx'));
const MeshtasticPage = lazy(() => import('./MeshtasticPage.tsx'));
const MeshCorePage = lazy(() => import('./MeshCorePage.tsx'));
const ReticulumPage = lazy(() => import('./ReticulumPage.tsx'));
const ChannelDatabasePage = lazy(() => import('./ChannelDatabasePage.tsx'));
const MapTilesPage = lazy(() => import('./MapTilesPage.tsx'));
const MapDataPage = lazy(() => import('./MapDataPage.tsx'));
const MeshHealthPage = lazy(() => import('./MeshHealthPage.tsx'));
const ScriptsPage = lazy(() => import('./ScriptsPage.tsx'));
const PrivacyPage = lazy(() => import('./PrivacyPage.tsx'));
const EmbedPage = lazy(() => import('./EmbedPage.tsx'));
const AnalyticsPage = lazy(() => import('./AnalyticsPage.tsx'));
const StoragePage = lazy(() => import('./StoragePage.tsx'));
const BackupPage = lazy(() => import('./BackupPage.tsx'));
const TranslationPage = lazy(() => import('./TranslationPage.tsx'));
const AtakPage = lazy(() => import('./AtakPage.tsx'));
const DevicesPage = lazy(() => import('../devices/DevicesPage.tsx'));


function ServerIndex() {
  const isPhone = useIsPhone();
  const { ready } = useServerAccess();
  const entries = useServerGroups().flatMap((g) => g.entries);
  if (isPhone) return <ServerList />;
  if (!ready) return <StateView kind="loading" />;
  // General is where the list starts on the boards (r4); else the first the user can open.
  const first = entries.find((e) => e.key === 'general') ?? entries[0];
  return first ? <Navigate replace to={first.to} /> : <StateView kind="noPermission" />;
}

export function ServerRoutes() {
  return (
    <Routes>
      <Route index element={<ServerIndex />} />
      <Route path="general" element={<GeneralPage />} />
      <Route path="notification-services" element={<NotificationServicesPage />} />
      <Route path="meshtastic" element={<MeshtasticPage />} />
      <Route path="meshcore" element={<MeshCorePage />} />
      <Route path="reticulum" element={<ReticulumPage />} />
      <Route path="channel-database" element={<ChannelDatabasePage />} />
      <Route path="map" element={<MapTilesPage />} />
      <Route path="map-data" element={<MapDataPage />} />
      <Route path="mesh-health" element={<MeshHealthPage />} />
      <Route path="scripts" element={<ScriptsPage />} />
      <Route path="privacy" element={<PrivacyPage />} />
      <Route path="embed" element={<EmbedPage />} />
      <Route path="analytics" element={<AnalyticsPage />} />
      <Route path="storage" element={<StoragePage />} />
      <Route path="backup" element={<BackupPage />} />
      <Route path="translation" element={<TranslationPage />} />
      <Route path="atak" element={<AtakPage />} />
      <Route path="devices" element={<DevicesPage />} />
      {Object.entries(SERVER_ALIASES).map(([from, to]) => (
        <Route key={from} path={from} element={<Navigate replace to={`/server/${to}`} />} />
      ))}
      <Route path="*" element={<Navigate replace to="/server" />} />
    </Routes>
  );
}
