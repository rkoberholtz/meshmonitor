/**
 * The MeshCore map's Layers: every switch of the Classic Map controls
 * (MeshCoreMapControls), in the Meshtastic map's groups. The state is
 * MeshCoreMap's own; nothing here sends on the mesh.
 */
import { useTranslation } from 'react-i18next';
import { NumberInput } from '../../components/common/NumberInput';
import { DuctingControl } from '../../components/map/DuctingControl';
import { PacketFlightsControl } from '../../components/map/PacketFlightsControl';
import MapLegend from '../../components/MapLegend';
import type { MeshCoreMapControlsProps } from '../../components/MeshCore/MeshCoreMapControls';
import { MESHCORE_CATEGORIES, NODE_TYPE_CATEGORY_META } from '../../utils/nodeTypeCategory';
import { useBaseMapItems } from '../map/deviceLayerGroups';
import type { LayerGroupSpec, LayerToggle } from '../map/LayerGroup';
import drawerStyles from '../map/LayersDrawer.module.css';
import styles from './MeshCoreMapPage.module.css';

export function useMeshCoreLayerGroups(p: MeshCoreMapControlsProps): LayerGroupSpec[] {
  const { t } = useTranslation();
  const base = useBaseMapItems(p);
  const off3D = p.effective3D ? t('workspace.map.not_in_3d') : undefined;
  const toggle = (id: string, label: string, checked: boolean, onChange: (v: boolean) => void, extra: Partial<LayerToggle> = {}): LayerToggle => ({
    kind: 'toggle', id, label, checked, onChange, ...extra,
  });
  const flat = { disabled: p.effective3D, title: off3D };
  const hours = p.positionHistoryHours;
  const days = hours / 24;

  return [
    {
      id: 'base',
      title: t('workspace.map.group_base'),
      summary: base.summary,
      items: base.items,
      more: [toggle('legend', t('workspace.map.legend'), p.showLegend, p.setShowLegend, { ...flat, children: !p.effective3D && <MapLegend showNodeTypes embedded /> })],
    },
    {
      id: 'nodes',
      title: t('workspace.map.group_nodes'),
      items: [
        ...MESHCORE_CATEGORIES.map((category) => {
          const meta = NODE_TYPE_CATEGORY_META[category];
          return toggle(`type-${category}`, t(meta.labelKey, meta.label), p.nodeTypeFilter[category] !== false, (v) => p.setNodeTypeEnabled(category, v));
        }),
        toggle('estimated', t('map.showEstimatedPositions'), p.showEstimatedPositions, p.setShowEstimatedPositions),
        toggle('accuracy', t('map.showAccuracyRegions'), p.showAccuracyRegions, p.setShowAccuracyRegions, flat),
      ],
      more: [
        toggle('repeaters-only', t('map.repeatersOnlyTitle', 'Show only repeaters and routers'), p.showRepeatersOnly, p.setShowRepeatersOnly),
        toggle('positionless', t('map.hidePositionlessAdverts', 'Hide nodes without a current position advert'), p.hidePositionlessAdverts, p.setHidePositionlessAdverts, {
          title: t(
            'map.hidePositionlessAdvertsHelp',
            'Hide MeshCore nodes whose latest advert carried no position. They are otherwise drawn at their last known position. Nodes with a live telemetry position stay.',
          ),
        }),
      ],
    },
    {
      id: 'links',
      title: t('workspace.map.group_links'),
      items: [
        toggle('paths', t('workspace.meshcore.map_paths'), p.showPaths, p.setShowPaths, flat),
        toggle('neighbors', t('workspace.meshcore.map_neighbours'), p.showNeighbors, p.setShowNeighbors),
        toggle('cross-source', t('map.cross_source.toggle', 'Show Cross-Source Links'), p.showCrossSourceLinks, p.setShowCrossSourceLinks, {
          title: t('map.cross_source.toggle_hint', 'One-way edges: one of your sources was heard by another. Dotted = likely relay (inferred). Dashed = heard by an MQTT gateway.'),
        }),
      ],
    },
    {
      id: 'overlays',
      title: t('workspace.map.group_overlays'),
      items: [
        toggle('history', t('workspace.meshcore.map_history'), p.showPositionHistory, p.setShowPositionHistory, {
          ...flat,
          children: (
            <div className={styles.history}>
              <label className={styles.historyRow}>
                <span>{t('workspace.meshcore.map_history_hours')}</span>
                <span>{hours < 24 ? `${hours} h` : `${days.toFixed(hours % 24 === 0 ? 0 : 1)} d`}</span>
                <input type="range" min={1} max={168} step={1} value={hours} onChange={(e) => p.setPositionHistoryHours(parseInt(e.target.value, 10))} />
              </label>
              {p.canEditRetention && (
                <label className={styles.historyRow}>
                  <span>{t('workspace.meshcore.map_keep_days')}</span>
                  <NumberInput
                    min={1}
                    max={365}
                    step={1}
                    integer
                    value={p.retentionDays}
                    onChange={p.setRetentionDays}
                    // Saves on blur; blank or out-of-range text is not saved (#5649).
                    onBlur={(e) => {
                      if (e.currentTarget.dataset.numberInvalid !== 'true') p.saveRetentionDays(p.retentionDays);
                    }}
                    className={drawerStyles.select}
                  />
                </label>
              )}
            </div>
          ),
        }),
        ...p.geoJsonLayers.map((layer) =>
          toggle(`geojson-${layer.id}`, layer.name, layer.visible, (v) => p.toggleGeoJsonLayer(layer.id, v), { ...flat, swatch: layer.style.color }),
        ),
        {
          kind: 'custom',
          id: 'ducting',
          on: p.showDucting,
          label: t('map.ducting.toggle'),
          node: (
            <DuctingControl
              checked={p.showDucting}
              onCheckedChange={p.setShowDucting}
              hoursAhead={p.ductingHoursAhead}
              onHoursAheadChange={p.setDuctingHoursAhead}
              sourceId={p.sourceId ?? undefined}
              disabledTitle={off3D}
            />
          ),
        },
      ],
      more: [
        toggle('polar', t('map.showPolarGrid'), p.showPolarGrid, p.setShowPolarGrid, {
          disabled: p.effective3D || !p.hasLocalPosition,
          title: off3D ?? (p.hasLocalPosition ? undefined : t('map.polarGridDisabledTooltip')),
        }),
        {
          kind: 'custom',
          id: 'packet-flights',
          on: p.showPacketFlights,
          label: t('map.packet_flights.toggle'),
          node: (
            <PacketFlightsControl
              checked={p.showPacketFlights}
              onCheckedChange={p.setShowPacketFlights}
              rate={p.packetFlightRate}
              onRateChange={p.setPacketFlightRate}
              stats={p.packetFlightsStats}
              disabledTitle={off3D}
            />
          ),
        },
        toggle('local-markers', t('map.showLocalMarkers', 'Show Local Markers'), p.showLocalMarkers, p.setShowLocalMarkers, flat),
      ],
    },
  ];
}
