/**
 * @vitest-environment jsdom
 *
 * The MeshCore map page (`map`): the list of what the map draws, its search,
 * Layers with every Classic switch, and Show on Map. The map itself
 * (MeshCoreMap) has its own tests; here it is a stub that draws every
 * positioned contact.
 */
import { useEffect, type ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { HELTEC, renderMeshCore } from './renderMeshCore';
import { MC } from '../../__fixtures__/meshcoreKeys';

vi.mock('../../../contexts/WebSocketContext', async (orig) => (await import('./mocks')).wsMock(orig));

const seen = vi.hoisted(() => ({ props: null as Record<string, unknown> | null, setShowPaths: null as unknown }));
vi.mock('../../../components/MeshCore/MeshCoreMap', () => ({
  MeshCoreMap: (p: { contacts: Array<{ publicKey: string; latitude?: number }>; onDrawnChange(c: unknown[]): void; renderControls(c: unknown, m: null): ReactNode }) => {
    seen.props = p as unknown as Record<string, unknown>;
    const { contacts, onDrawnChange } = p;
    useEffect(() => onDrawnChange(contacts.filter((c) => typeof c.latitude === 'number')), [contacts, onDrawnChange]);
    const controls = new Proxy(
      { sourceId: 'src-heltec', viewMode: '2d', nodeTypeFilter: {}, geoJsonLayers: [{ id: 'g1', name: 'County lines', visible: true, style: { color: 'red' } }], positionHistoryHours: 24, retentionDays: 7, measurePointCount: 3, canWriteLocalMarkers: true, showPaths: true, setShowPaths: seen.setShowPaths, hasLocalPosition: true } as Record<string, unknown>,
      // React's development build reads symbols too, when it measures a slow render.
      { get: (target, key: string | symbol) => (typeof key === 'symbol' ? undefined : key in target ? target[key] : /^(set|on|toggle)/.test(key) ? () => {} : false) },
    );
    return <div data-testid="mc-map">{p.renderControls(controls, null)}</div>;
  },
}));

beforeEach(() => {
  seen.props = null;
  seen.setShowPaths = vi.fn();
});

const rows = async () => within(await screen.findByRole('list', { name: 'On the map' }));

describe('MeshCore map page', () => {
  it('lists the nodes on the map, leads to Nodes, and sends nothing', async () => {
    const { log, container } = renderMeshCore(`${HELTEC}/map`);
    expect(await (await rows()).findByRole('button', { name: /Lycabettus Repeater/ })).toBeInTheDocument();
    const count = (await rows()).getAllByRole('button').length;
    expect(screen.getByRole('heading', { name: new RegExp(`On the map · ${count}`) })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open in Nodes' })).toHaveAttribute('href', `${HELTEC}/nodes`);
    expect(container.querySelector('.meshcore-page')).toBeNull();
    expect(log.writes).toEqual([]);
  });

  it('the search narrows the list and the map alike', async () => {
    renderMeshCore(`${HELTEC}/map`);
    await (await rows()).findByRole('button', { name: /Lycabettus Repeater/ });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'lycab' } });
    await waitFor(async () => expect((await rows()).getAllByRole('button')).toHaveLength(1));
    const keys = (seen.props!.contacts as Array<{ publicKey: string; isLocal?: boolean }>).filter((c) => !c.isLocal).map((c) => c.publicKey);
    expect(keys).toEqual([MC.lycabettus]);
  });

  it('picking a row asks the map for that node and marks the row', async () => {
    renderMeshCore(`${HELTEC}/map`);
    const row = await (await rows()).findByRole('button', { name: /Lycabettus Repeater/ });
    fireEvent.click(row);
    expect(seen.props).toMatchObject({ selectedPublicKey: MC.lycabettus, pendingPopupPublicKey: MC.lycabettus });
    expect(row).toHaveAttribute('aria-current', 'true');
  });

  it('Show on Map opens on the node in the address', async () => {
    renderMeshCore(`${HELTEC}/map?node=${MC.lycabettus}`);
    await screen.findByTestId('mc-map');
    expect(seen.props).toMatchObject({ selectedPublicKey: MC.lycabettus, pendingPopupPublicKey: MC.lycabettus });
  });

  it('Layers holds the Classic switches, and a switch sets the map\'s own state', async () => {
    renderMeshCore(`${HELTEC}/map`);
    fireEvent.click(await screen.findByRole('button', { name: 'Layers' }));
    const drawer = await screen.findByTestId('layers-drawer');
    for (const b of within(drawer).getAllByRole('button', { expanded: false })) fireEvent.click(b);
    for (const b of within(drawer).queryAllByRole('button', { name: /more ·/ })) fireEvent.click(b);
    for (const name of ['Legend', 'Repeater', 'Companion', 'Show only repeaters and routers', 'Hide nodes without a current position advert', 'Paths', 'Neighbours', 'Show Cross-Source Links', 'Position history', 'County lines', 'Show Polar Grid', 'Show Local Markers']) {
      expect(within(drawer).getByRole('switch', { name })).toBeInTheDocument();
    }
    fireEvent.click(within(drawer).getByRole('switch', { name: 'Paths' }));
    expect(seen.setShowPaths).toHaveBeenCalledWith(false);
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('layers-drawer')).toBeNull());
  });

  it('a hidden list stays hidden, with its filters on the toolbar', async () => {
    renderMeshCore(`${HELTEC}/map`);
    fireEvent.click(await screen.findByRole('button', { name: 'Hide the node list' }));
    expect(screen.queryByRole('list', { name: 'On the map' })).toBeNull();
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
    expect(localStorage.getItem('meshcore-list-collapsed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Show the node list' }));
    expect(await screen.findByRole('list', { name: 'On the map' })).toBeInTheDocument();
  });
});
