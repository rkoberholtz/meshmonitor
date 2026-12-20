/**
 * @vitest-environment jsdom
 *
 * #5964: the MeshCore map's pending popup. Node Details' Show on Map sets
 * `pendingPopupPublicKey`; the map opens that node's popup when its marker is
 * added to the map, once and only once, then reports it handled. A request
 * for a node the map does not draw is dropped.
 */
import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';
vi.mock('./hooks/useMeshCoreEstimatedPositions', () => ({ useMeshCoreEstimatedPositions: () => [] }));
import { MeshCoreMap } from './MeshCoreMap';

// WP3 (#6260): the map now pulls in the 3D toggle, local-marker authoring and
// permission hooks. Stub them so these suites stay about their own feature.
vi.mock('../../init', () => ({ appBasename: '' }));
const leaflet = vi.hoisted(() => ({ setView: vi.fn(), getZoom: () => 5 }));
vi.mock('../map/MapInstanceBridge', async () => {
  const { useEffect } = await import('react');
  return {
    MapInstanceBridge: ({ onMap }: { onMap: (m: unknown) => void }) => {
      useEffect(() => onMap(leaflet), [onMap]);
      return null;
    },
  };
});
vi.mock('../map/LocalMarkerPlacementBridge', () => ({ default: () => null }));
vi.mock('../map/layers/MapMarkersLayer', () => ({ LocalMarkers: () => null }));
vi.mock('../map/layers/CrossSourceLinksLayer', () => ({ CrossSourceLinksLayer: () => null }));
vi.mock('../../hooks/useTerrainCapabilities', () => ({
  useTerrainCapabilities: () => ({ enabled: false, terrainTiles: false, isLoading: false }),
}));
vi.mock('../../hooks/useMapMarkers', () => ({
  useMapMarkers: () => ({ markers: [], isLoading: false, create: vi.fn(), update: vi.fn(), remove: vi.fn() }),
}));
vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ hasPermission: () => false }),
}));


type Descriptor = { key: string; eventHandlers?: { add?: (e: { target: unknown }) => void; remove?: () => void } };
let lastMarkers: Descriptor[] = [];
const baseMapKeys: string[] = [];

// #4835: the live packet traffic layer pulls in the socket context; off by default here.
// #5972: the ducting hooks need a QueryClient; with the admin switch off the
// control renders nothing and the layer never mounts.
vi.mock('../../hooks/useDuctingForecast', () => ({
  useDuctingEnabled: () => false,
  useDuctingForecast: () => ({ data: undefined }),
  DUCTING_MAX_HOURS_AHEAD: 72,
  DUCTING_STEP_HOURS: 3,
}));
vi.mock('../map/layers/PacketFlightsLayer', () => ({ PacketFlightsLayer: () => null }));

vi.mock('../map/BaseMap', () => ({
  BaseMap: ({ children, center, zoom }: { children: ReactNode; center: [number, number]; zoom: number }) => {
    baseMapKeys.push(`${center[0]}-${center[1]}-${zoom}`);
    return <div data-testid="base-map">{children}</div>;
  },
}));
vi.mock('../map/layers/NodeMarkersLayer', () => ({
  NodeMarkersLayer: ({ markers }: { markers: Descriptor[] }) => {
    lastMarkers = markers;
    return null;
  },
}));
vi.mock('../map/layers/NeighborLinksLayer', () => ({ NeighborLinksLayer: () => null }));
vi.mock('../GeoJsonOverlay', () => ({ default: () => null }));
vi.mock('../MapLegend', () => ({ default: () => null }));
vi.mock('../MeasureDistanceController', () => ({ default: () => null }));
vi.mock('../PolarGridOverlay', () => ({ default: () => null }));
vi.mock('react-leaflet', () => ({
  Popup: ({ children }: { children: ReactNode }) => <>{children}</>,
  Tooltip: ({ children }: { children: ReactNode }) => <>{children}</>,
  Polyline: () => null,
}));
vi.mock('../../contexts/SettingsContext', () => ({
  useNodeListStyle: () => 'monochrome',
  useSettings: () => ({ mapTileset: 'osm', customTilesets: [], setMapTileset: vi.fn() }),
  useDisplaySettings: () => ({ timeFormat: '24', dateFormat: 'MM/DD/YYYY' }),
}));
vi.mock('../../contexts/SourceContext', () => ({ useSource: () => ({ sourceId: 'src-1' }) }));
vi.mock('../../services/api', () => ({
  default: {
    getBaseUrl: vi.fn().mockResolvedValue(''),
    get: vi.fn().mockResolvedValue({ success: true, data: { items: [] } }),
  },
}));
vi.mock('../../hooks/useCsrfFetch', () => ({ useCsrfFetch: () => vi.fn().mockResolvedValue({ ok: true }) }));

const KEY_A = 'a1'.repeat(32);
const KEY_B = 'b2'.repeat(32);
const contacts = [
  { publicKey: KEY_A, advName: 'Alpha', advType: 1, latitude: 45.1, longitude: -75.1 },
  { publicKey: KEY_B, advName: 'Bravo', advType: 2, latitude: 45.2, longitude: -75.2 },
];

const fakeMarker = () => ({ openPopup: vi.fn() });
const addMarker = (key: string, marker: { openPopup: () => void }) => {
  const d = lastMarkers.find((m) => m.key === key);
  act(() => d?.eventHandlers?.add?.({ target: marker }));
};

describe('MeshCoreMap — pending popup (#5964)', () => {
  beforeEach(() => {
    localStorage.clear();
    lastMarkers = [];
    baseMapKeys.length = 0;
  });

  it('centres and zooms on the selected node', () => {
    render(<MeshCoreMap contacts={contacts} selectedPublicKey={KEY_B} pendingPopupPublicKey={KEY_B} />);
    expect(baseMapKeys.at(-1)).toBe('45.2--75.2-12');
  });

  it('opens the pending node popup when its marker is added, once', () => {
    const onHandled = vi.fn();
    render(
      <MeshCoreMap contacts={contacts} selectedPublicKey={KEY_B} pendingPopupPublicKey={KEY_B} onPendingPopupHandled={onHandled} />,
    );
    const other = fakeMarker();
    addMarker(KEY_A, other);
    expect(other.openPopup).not.toHaveBeenCalled();

    const first = fakeMarker();
    addMarker(KEY_B, first);
    expect(first.openPopup).toHaveBeenCalledTimes(1);
    expect(onHandled).toHaveBeenCalledTimes(1);

    // A remount re-adds the marker before the owner clears the key: no reopen.
    const again = fakeMarker();
    addMarker(KEY_B, again);
    expect(again.openPopup).not.toHaveBeenCalled();
    expect(onHandled).toHaveBeenCalledTimes(1);
  });

  it('does not reopen on later re-renders once the owner clears the key', () => {
    const onHandled = vi.fn();
    const { rerender } = render(
      <MeshCoreMap contacts={contacts} selectedPublicKey={KEY_B} pendingPopupPublicKey={KEY_B} onPendingPopupHandled={onHandled} />,
    );
    addMarker(KEY_B, fakeMarker());
    rerender(
      <MeshCoreMap contacts={[...contacts]} selectedPublicKey={KEY_B} pendingPopupPublicKey={null} onPendingPopupHandled={onHandled} />,
    );
    const later = fakeMarker();
    addMarker(KEY_B, later);
    expect(later.openPopup).not.toHaveBeenCalled();
    expect(onHandled).toHaveBeenCalledTimes(1);
  });

  it('opens nothing without a pending key', () => {
    render(<MeshCoreMap contacts={contacts} selectedPublicKey={KEY_B} />);
    const m = fakeMarker();
    addMarker(KEY_B, m);
    expect(m.openPopup).not.toHaveBeenCalled();
  });

  it('drops a request for a node the map does not draw', () => {
    const onHandled = vi.fn();
    const missing = 'c3'.repeat(32);
    render(
      <MeshCoreMap contacts={contacts} selectedPublicKey={missing} pendingPopupPublicKey={missing} onPendingPopupHandled={onHandled} />,
    );
    expect(onHandled).toHaveBeenCalledTimes(1);
  });

  it('waits while the first snapshot is still loading', () => {
    const onHandled = vi.fn();
    render(
      <MeshCoreMap contacts={[]} selectedPublicKey={KEY_A} pendingPopupPublicKey={KEY_A} onPendingPopupHandled={onHandled} isLoading />,
    );
    expect(onHandled).not.toHaveBeenCalled();
  });

  describe('with its own controls (the Workspace map page)', () => {
    const controls = () => <div data-testid="own-controls" />;
    beforeEach(() => leaflet.setView.mockClear());

    it('draws those controls, reports what it draws, and keeps its view while the contacts change', () => {
      const onDrawnChange = vi.fn();
      const { rerender, getByTestId } = render(<MeshCoreMap contacts={contacts} selectedPublicKey={null} renderControls={controls} onDrawnChange={onDrawnChange} />);
      expect(getByTestId('own-controls')).toBeTruthy();
      expect(onDrawnChange.mock.lastCall![0].map((c: { publicKey: string }) => c.publicKey)).toEqual([KEY_A, KEY_B]);
      expect(leaflet.setView).toHaveBeenCalledTimes(1);
      const pane = getByTestId('base-map');
      rerender(<MeshCoreMap contacts={[contacts[1]]} selectedPublicKey={null} renderControls={controls} onDrawnChange={onDrawnChange} />);
      expect(onDrawnChange.mock.lastCall![0]).toHaveLength(1);
      expect(leaflet.setView).toHaveBeenCalledTimes(1);
      expect(getByTestId('base-map')).toBe(pane);
    });

    it('a requested node that is already drawn is centred and opens its popup, again on a second request', () => {
      const onHandled = vi.fn();
      const view = (pending: string | null) => (
        <MeshCoreMap contacts={contacts} selectedPublicKey={KEY_B} pendingPopupPublicKey={pending} onPendingPopupHandled={onHandled} renderControls={controls} />
      );
      const { rerender } = render(view(null));
      const marker = fakeMarker();
      addMarker(KEY_B, marker);
      for (const n of [1, 2]) {
        rerender(view(KEY_B));
        expect(marker.openPopup).toHaveBeenCalledTimes(n);
        expect(onHandled).toHaveBeenCalledTimes(n);
        expect(leaflet.setView).toHaveBeenLastCalledWith([45.2, -75.2], 12, { animate: false });
        rerender(view(null));
      }
    });
  });
});
