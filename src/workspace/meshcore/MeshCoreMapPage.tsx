/**
 * The MeshCore map (`/source/:id/map`) in the Meshtastic map's layout
 * (map/DeviceMap): "On the map" beside it with the search, the age window and
 * More filters, Layers in a drawer, and the map buttons bottom right; on a
 * phone the map is full screen with the list and Layers as sheets.
 *
 * The map and its layers are today's MeshCoreMap; the rows, age windows,
 * ignore list, filters and sort are those of Nodes. A node's popup opens its
 * node page. Nothing here sends on the mesh.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import L from 'leaflet';
import { UiIcon } from '../../components/icons';
import NodeQuickAgeFilter from '../../components/NodeQuickAgeFilter';
import { MeshCoreMap } from '../../components/MeshCore/MeshCoreMap';
import type { MeshCoreMapControlsProps } from '../../components/MeshCore/MeshCoreMapControls';
import { meshcoreRoleLabel, meshcoreRoleLabelKey } from '../../components/MeshCore/meshcoreRole';
import PublicInstanceNotice from '../../components/PublicInstanceNotice';
import { useSettings } from '../../contexts/SettingsContext';
import { useHiddenMeshCoreKeys, useMeshCoreIgnoredNodes } from '../../hooks/useMeshCoreFilters';
import { useNodeDisplaySettings } from '../../hooks/useNodeDisplaySettings';
import { useNodeQuickAgeFilter } from '../../hooks/useNodeQuickAgeFilter';
import { usePersistedListSort } from '../../hooks/usePersistedListSort';
import { usePersistedNodeFilters } from '../../hooks/usePersistedNodeFilters';
import { usePublicInstanceView } from '../../hooks/usePublicInstanceView';
import type { SecurityFilter, SortField } from '../../types/ui';
import { formatRelativeTime } from '../../utils/datetime';
import type { MeshCoreContact } from '../../utils/meshcoreHelpers';
import { indexNodeFields, mergeNodeFields } from '../../utils/meshcoreNodeFieldMerge';
import {
  filterMeshCoreRowsByAge,
  mergeNodesAndContacts,
  MESHCORE_NODE_SORT_FIELDS,
  MESHCORE_ROLE_FILTER_OPTIONS,
  meshcoreMarkerOpacities,
  meshcoreNodeSortKey,
  toMeshCoreFilterSubject,
  type MeshCoreNodeRow,
} from '../../utils/meshcoreNodeRows';
import { DEFAULT_NODE_FILTERS, passesNodeFilters } from '../../utils/nodeAdvancedFilter';
import { orderFavoritesFirst, sortByKey } from '../../utils/nodeSort';
import { useStoredFlag } from '../map/deviceLayerGroups';
import LayerGroup from '../map/LayerGroup';
import LayersDrawer from '../map/LayersDrawer';
import MapToolbar, { MapControls } from '../map/MapToolbar';
import NodeFiltersSheet from '../nodes/NodeFiltersSheet';
import Sheet from '../patterns/Sheet';
import { useIsPhone } from '../shell/useIsPhone';
import { useMeshCoreLayerGroups } from './meshcoreLayerGroups';
import { MESHCORE_NODE_FILTER_FEATURES } from './meshcoreNodeFilters';
import { keyFill, shortMark } from './meshcoreLabels';
import { useMeshCoreRuntime } from './runtime';
import drawerStyles from '../map/LayersDrawer.module.css';
import mapStyles from '../map/DeviceMap.module.css';
import phoneStyles from '../map/PhoneMap.module.css';
import styles from './MeshCoreMapPage.module.css';

type Panel = 'layers' | 'list' | null;

export default function MeshCoreMapPage({ focus, request }: { focus: string | null; request: string }) {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const navigate = useNavigate();
  const { sourceId, meshCore } = useMeshCoreRuntime();
  const { nodes, contacts, hasLoadedOnce } = meshCore;
  const display = useNodeDisplaySettings(sourceId);
  const { maxNodeAgeHours, maxInfraNodeAgeHours, nodeDimmingEnabled, nodeDimmingStartHours, nodeDimmingMinOpacity } = display;
  const [quickAgeHours] = useNodeQuickAgeFilter();
  const ignored = useHiddenMeshCoreKeys(useMeshCoreIgnoredNodes(sourceId).data);
  const { hideLongNames } = usePublicInstanceView();
  const { field, direction } = usePersistedListSort<SortField>('meshcoreNodesSort', MESHCORE_NODE_SORT_FIELDS, { field: 'lastHeard', direction: 'desc' });
  const [nodeFilters, setNodeFilters] = usePersistedNodeFilters('meshcoreNodeFilters');
  const [securityFilter, setSecurityFilter] = useState<SecurityFilter>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [search, setSearch] = useState('');
  // The Classic map's own setting, kept under its key.
  const [listHidden, setListHidden] = useStoredFlag('meshcore-list-collapsed');
  const [panel, setPanel] = useState<Panel>(null);
  const [selected, setSelected] = useState<string | null>(focus);
  const [popup, setPopup] = useState<string | null>(focus);
  const [drawn, setDrawn] = useState<MeshCoreContact[]>([]);

  // Show on Map from a node's page: each visit asks again, also for the same node.
  const handled = useRef(request);
  useEffect(() => {
    if (handled.current === request) return;
    handled.current = request;
    if (!focus) return;
    setSelected(focus);
    setPopup(focus);
  }, [focus, request]);

  const companionAgeHours = quickAgeHours ?? maxNodeAgeHours;
  const infraAgeHours = quickAgeHours ?? maxInfraNodeAgeHours;
  const aged = useMemo(() => {
    const rows = mergeNodesAndContacts(nodes, contacts, ignored);
    // Public instance (#5156): names arrive blank, so label a row by its key.
    const named = hideLongNames ? rows.map((r) => (r.hasName ? r : { ...r, name: r.publicKey.slice(0, 12), hasName: true })) : rows;
    return filterMeshCoreRowsByAge(named, { companionAgeHours, infraAgeHours, hideIncompleteNodes: display.hideIncompleteNodes });
  }, [nodes, contacts, ignored, hideLongNames, companionAgeHours, infraAgeHours, display.hideIncompleteNodes]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const kept = aged.filter(
      (r) =>
        passesNodeFilters(toMeshCoreFilterSubject(r), nodeFilters, { securityFilter }) &&
        (!q || r.name.toLowerCase().includes(q) || r.publicKey.toLowerCase().includes(q)),
    );
    return orderFavoritesFirst(kept, (part) => sortByKey(part, (r) => meshcoreNodeSortKey(r, field), direction));
  }, [aged, nodeFilters, securityFilter, search, field, direction]);
  const opacities = useMemo(
    () => meshcoreMarkerOpacities(aged, { maxNodeAgeHours, maxInfraNodeAgeHours, nodeDimmingEnabled, nodeDimmingStartHours, nodeDimmingMinOpacity }),
    [aged, maxNodeAgeHours, maxInfraNodeAgeHours, nodeDimmingEnabled, nodeDimmingStartHours, nodeDimmingMinOpacity],
  );

  // The map gets the list's set, and always the local node (the centre of the paths and the polar grid).
  const mapContacts = useMemo(() => {
    const keys = new Set(rows.map((r) => r.publicKey));
    const index = indexNodeFields(nodes);
    return contacts.filter((c) => keys.has(c.publicKey) || c.isLocal === true).map((c) => mergeNodeFields(c, index));
  }, [rows, contacts, nodes]);
  const drawnKeys = useMemo(() => new Set(drawn.map((c) => c.publicKey)), [drawn]);
  const listed = rows.filter((r) => drawnKeys.has(r.publicKey));

  const onMore = useCallback(
    (key: string) => void navigate(`/source/${encodeURIComponent(sourceId)}/node/${encodeURIComponent(key)}`),
    [navigate, sourceId],
  );
  const clearPopup = useCallback(() => setPopup(null), []);
  const pick = (key: string) => {
    setSelected(key);
    setPopup(key);
    if (isPhone) setPanel(null);
  };
  useEffect(() => {
    if (isPhone || panel === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) setPanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isPhone, panel]);

  const filtersActive = JSON.stringify(nodeFilters) !== JSON.stringify(DEFAULT_NODE_FILTERS) || securityFilter !== 'all';
  const searchBox = (className: string) => (
    <label className={className}>
      <UiIcon name="search" size={18} />
      <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('nodes.filter_placeholder')} aria-label={t('nodes.filter_title')} />
    </label>
  );
  const filters = (
    <>
      {searchBox(mapStyles.search)}
      <span className={mapStyles.chip}>
        <NodeQuickAgeFilter settingsHours={maxNodeAgeHours} variant="meshcore" />
      </span>
      <button type="button" className={mapStyles.chip} aria-pressed={filtersActive} title={t('nodes.filter_title')} onClick={() => setFiltersOpen(true)}>
        <UiIcon name="filter" size={16} />
        {t('workspace.map.more_filters')}
      </button>
    </>
  );
  const list = <Rows sourceId={sourceId} rows={listed} ready={hasLoadedOnce} filtered={filtersActive || search.trim() !== ''} selected={selected} onPick={pick} />;

  return (
    <div className={mapStyles.page}>
      <div className={mapStyles.main}>
        {!isPhone && !listHidden && (
          <section className={mapStyles.list} aria-labelledby="map-list-title">
            <div className={mapStyles.listHead}>
              <h2 id="map-list-title" className={mapStyles.listTitle}>
                {t('workspace.map.on_the_map')} <span className={mapStyles.count}>· {listed.length}</span>
              </h2>
              <button type="button" className={mapStyles.iconButton} onClick={() => setListHidden(true)} aria-label={t('workspace.map.list_hide')}>
                <UiIcon name="back" size={18} />
              </button>
            </div>
            <div className={mapStyles.listFilters}>{filters}</div>
            {list}
          </section>
        )}
        <div className={`${mapStyles.mapArea} ${styles.mapArea}`} data-panel={panel ? 'open' : undefined}>
          <MeshCoreMap
            contacts={mapContacts}
            markerOpacityByKey={opacities}
            nodeAgeHours={companionAgeHours}
            selectedPublicKey={selected}
            onNavigateToDm={onMore}
            isLoading={!hasLoadedOnce}
            resizeTrigger={`${listHidden}-${isPhone}`}
            pendingPopupPublicKey={popup}
            onPendingPopupHandled={clearPopup}
            onDrawnChange={setDrawn}
            renderControls={(controls, map) => (
              <Controls
                controls={controls}
                map={map}
                drawn={drawn}
                panel={panel}
                onPanel={setPanel}
                search={searchBox(phoneStyles.pill)}
                list={list}
                count={listed.length}
              >
                {listHidden && (
                  <>
                    <button type="button" className={mapStyles.listOpen} onClick={() => setListHidden(false)} aria-label={t('workspace.map.list_show')}>
                      <UiIcon name="list" size={18} />
                      <span>{t('workspace.map.on_the_map')}</span>
                    </button>
                    {filters}
                  </>
                )}
              </Controls>
            )}
          />
        </div>
      </div>
      <NodeFiltersSheet
        fromMap
        open={filtersOpen}
        nodeFilters={nodeFilters}
        securityFilter={securityFilter}
        onNodeFiltersChange={setNodeFilters}
        onSecurityFilterChange={setSecurityFilter}
        onClose={() => setFiltersOpen(false)}
        channels={[]}
        features={MESHCORE_NODE_FILTER_FEATURES}
        roleOptions={MESHCORE_ROLE_FILTER_OPTIONS.map((o) => ({ value: o.value, label: t(meshcoreRoleLabelKey(o.value), o.label) }))}
      />
    </div>
  );
}

/** What floats over the map: the toolbar, the Layers drawer and the map buttons; on a phone the top bar and sheets. */
function Controls({
  controls: c, map, drawn, panel, onPanel, search, list, count, children,
}: {
  controls: MeshCoreMapControlsProps;
  map: L.Map | null;
  drawn: MeshCoreContact[];
  panel: Panel;
  onPanel(panel: Panel): void;
  search: ReactNode;
  list: ReactNode;
  count: number;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const isPhone = useIsPhone();
  const groups = useMeshCoreLayerGroups(c);
  const layers = t('workspace.map.layers');
  const nodeList = t('nodes.node_list');
  const addMarker = t('workspace.meshcore.map_add_marker');
  const buttons = !c.effective3D && (
    <MapControls
      canFit={drawn.length > 0}
      onFit={() => map?.fitBounds(L.latLngBounds(drawn.map((n) => [n.latitude!, n.longitude!])), { padding: [40, 40], maxZoom: 14 })}
      measureActive={c.measureActive}
      measureDisabled={c.measurePointCount < 2}
      onMeasure={c.setMeasureActive}
    >
      {c.canWriteLocalMarkers && (
        <button type="button" className={mapStyles.control} onClick={c.onAddLocalMarker} disabled={c.placingLocalMarker} aria-label={addMarker}
          title={t('localMarkers.addTitle', 'Place a local marker by clicking on the map. It is never sent to the mesh.')}>
          <UiIcon name="plus" size={20} />
        </button>
      )}
    </MapControls>
  );

  if (!isPhone) {
    return (
      <div className={mapStyles.overlay}>
        <MapToolbar layersOpen={panel === 'layers'} onLayers={() => onPanel(panel === 'layers' ? null : 'layers')}>
          {children}
        </MapToolbar>
        <div className={mapStyles.columns}>
          <span className={mapStyles.spacer} />
          <div className={mapStyles.panel}>{panel === 'layers' && <LayersDrawer groups={groups} onClose={() => onPanel(null)} />}</div>
        </div>
        <div className={mapStyles.foot}>
          <span className={mapStyles.spacer} />
          {buttons}
        </div>
      </div>
    );
  }
  return (
    <>
      <div className={phoneStyles.overlay}>
        <div className={phoneStyles.top}>
          <Link className={phoneStyles.button} to={`/source/${encodeURIComponent(c.sourceId ?? '')}`}>
            <UiIcon name="back" size={22} />
            <span className={phoneStyles.srOnly}>{t('common.back')}</span>
          </Link>
          {search}
          <button type="button" className={phoneStyles.button} aria-label={layers} title={layers} onClick={() => onPanel('layers')}>
            <UiIcon name="map" size={22} />
          </button>
        </div>
        <div className={phoneStyles.side}>
          <button type="button" className={phoneStyles.button} aria-label={nodeList} title={nodeList} onClick={() => onPanel('list')}>
            <UiIcon name="list" size={22} />
          </button>
          {buttons}
        </div>
      </div>
      <Sheet open={panel === 'layers'} onClose={() => onPanel(null)} title={layers} side="bottom">
        <div className={`${drawerStyles.body} ${drawerStyles.phone}`}>
          {groups.map((g) => <LayerGroup key={g.id} group={g} />)}
        </div>
      </Sheet>
      <Sheet open={panel === 'list'} onClose={() => onPanel(null)} title={`${t('workspace.map.on_the_map')} · ${count}`} side="bottom">
        <div className={phoneStyles.list}>
          <PublicInstanceNotice />
          {list}
        </div>
      </Sheet>
    </>
  );
}

/** The two-line rows of the nodes on the map, and the way to the full list. */
function Rows({ sourceId, rows, ready, filtered, selected, onPick }: { sourceId: string; rows: MeshCoreNodeRow[]; ready: boolean; filtered: boolean; selected: string | null; onPick(key: string): void }) {
  const { t } = useTranslation();
  const { coarseTime } = usePublicInstanceView();
  const { timeFormat, dateFormat } = useSettings();
  return (
    <>
      <ul className={mapStyles.rows} aria-label={t('workspace.map.on_the_map')}>
        {ready && rows.length === 0 && <li className={styles.emptyList}>{t(filtered ? 'meshcore.nodes.no_filter_results' : 'workspace.meshcore.map_empty')}</li>}
        {rows.map((r) => {
          const line = [
            t(meshcoreRoleLabelKey(r.advType), meshcoreRoleLabel(r.advType)),
            typeof r.pathLen === 'number' && r.pathLen >= 0 ? (r.pathLen === 0 ? t('workspace.chat.direct') : t('workspace.meshcore.hops', { count: r.pathLen })) : null,
            typeof r.snr === 'number' ? `${r.snr.toFixed(1)} dB` : null,
          ].filter(Boolean).join(' · ');
          return (
            <li key={r.publicKey}>
              <button type="button" className={mapStyles.row} aria-current={selected === r.publicKey || undefined} onClick={() => onPick(r.publicKey)}>
                <span className={mapStyles.avatar} style={keyFill(r.publicKey)} aria-hidden="true">{shortMark(r.name)}</span>
                <span className={mapStyles.rowText}>
                  <span className={`${mapStyles.rowName} ${mapStyles.ellipsis}`}>{r.name}</span>
                  <span className={`${mapStyles.rowLine} ${mapStyles.ellipsis}`}>{line}</span>
                  {r.lastHeard ? <span className={mapStyles.time}>{formatRelativeTime(r.lastHeard, timeFormat, dateFormat, false, { coarseHour: coarseTime })}</span> : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <Link className={mapStyles.listFoot} to={`/source/${encodeURIComponent(sourceId)}/nodes`}>
        {t('workspace.map.open_in_nodes')}
        <UiIcon name="chevronRight" size={16} />
      </Link>
    </>
  );
}
