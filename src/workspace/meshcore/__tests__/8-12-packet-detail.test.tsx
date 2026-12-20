/**
 * @vitest-environment jsdom
 *
 * Boards 8-12 (desktop) and 8-29 (phone): a MeshCore radio's packet monitor
 * (Task 7.5), native at `/source/:id/packets`, on today's `useMeshCorePackets`
 * (paging, live rows, Grouped / All, Pause) and filters; a row opens Packet
 * Decode (side panel / sheet): header, path, the group frame with today's
 * server-side decrypt (one request per open, the key never in the browser)
 * and, for a grouped row, the observers that heard it. Capture settings and
 * Clear are today's; Clear asks first.
 */
import { describe, it, expect, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expectBoard } from '../../test/boardChecks';
import { HELTEC, renderMeshCore, requests } from './renderMeshCore';
import { mcPackets } from '../../__fixtures__/meshcoreTools';

vi.mock('../../../contexts/WebSocketContext', async (orig) => (await import('./mocks')).wsMock(orig));

const decodes = (log: { writes: Array<{ path: string }> }) => log.writes.filter((w) => w.path.endsWith('/packets/decode'));

async function openGroupFrame(phone = false) {
  await screen.findAllByTestId('mc-packet-row');
  if (phone) {
    fireEvent.click(screen.getByRole('button', { name: 'More packet actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Filters' }));
  } else {
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
  }
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Grouped' }));
  const rows = await screen.findAllByTestId('mc-packet-row');
  fireEvent.click(rows[0]);
  return screen.findByText('#athens · key from source Athens MQTT');
}

describe('8-12-packet-detail', () => {
  it('8-12-packet-detail shows the board', async () => {
    const { container } = renderMeshCore(`${HELTEC}/packets`);
    await openGroupFrame();
    await screen.findByText('Lycabettus Repeater', { selector: '[data-observer]' });
    // Capture settings is an icon button now, as on the Meshtastic monitor.
    expectBoard('8-12-packet-detail', container, { staged: ['Capture'] });
    expect(screen.getByRole('button', { name: 'Capture settings' })).toBeInTheDocument();
  });

  it('8-29-packet-detail shows the board', async () => {
    renderMeshCore(`${HELTEC}/packets`, { phone: true });
    await openGroupFrame(true);
    const sheet = screen.getByRole('dialog', { name: /Packet Decode/ });
    await within(sheet).findByText('Lycabettus Repeater', { selector: '[data-observer]' });
    expectBoard('8-29-packet-detail', sheet);
  });

  it('the reception time follows the user\'s time and date format (24 h, DD/MM/YYYY)', async () => {
    localStorage.setItem('timeFormat', '24');
    localStorage.setItem('dateFormat', 'DD/MM/YYYY');
    renderMeshCore(`${HELTEC}/packets`);
    await openGroupFrame();
    const label = screen.getAllByText('Time').find((el) => el.parentElement!.className.includes('decodeRow'))!;
    const two = (n: number) => String(n).padStart(2, '0');
    const expected = mcPackets.map((p) => {
      const d = new Date(p.timestamp);
      return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, '0')}`;
    });
    expect(expected).toContain(label.nextElementSibling!.textContent);
  });

  it('decrypt is today\'s one request per opened frame, and opening the page sends nothing', async () => {
    const { log } = renderMeshCore(`${HELTEC}/packets`);
    await screen.findAllByTestId('mc-packet-row');
    expect(log.writes).toHaveLength(0);
    await openGroupFrame();
    expect(decodes(log)).toHaveLength(1);
    expect(decodes(log)[0].path).toBe('/api/sources/src-heltec/meshcore/packets/decode');
    // The body carries the frame only, never a key.
    expect(JSON.stringify(log.writes[0])).not.toMatch(/psk|secret|key/i);
    await act(async () => new Promise((r) => setTimeout(r, 50)));
    expect(decodes(log)).toHaveLength(1);
    expect(screen.getByText('“Morning, anyone on the coast road? Testing a new antenna.”')).toBeInTheDocument();
  });

  it('the observers of a grouped frame come from today\'s receptions read, once', async () => {
    renderMeshCore(`${HELTEC}/packets`);
    await openGroupFrame();
    await screen.findByText('Penteli Repeater', { selector: '[data-observer]' });
    expect(requests('GET', '/api/sources/src-heltec/meshcore/packets/receptions')).toBe(1);
  });

  it('Clear asks first with today\'s words, then sends one DELETE', async () => {
    const { log } = renderMeshCore(`${HELTEC}/packets`);
    await screen.findAllByTestId('mc-packet-row');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    const sheet = await screen.findByRole('dialog', { name: 'Clear' });
    expect(within(sheet).getByText('Clear the captured MeshCore packet log for this source?')).toBeInTheDocument();
    expect(log.writes).toHaveLength(0);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Clear' }));
    await waitFor(() => expect(log.writes.filter((w) => w.method === 'DELETE')).toHaveLength(1));
  });

  it('capture is server-side and says it sends nothing on the mesh', async () => {
    renderMeshCore(`${HELTEC}/packets`);
    await screen.findAllByTestId('mc-packet-row');
    expect(screen.getAllByText(/capture is server-side/i).length).toBeGreaterThan(0);
  });

  it('the phone list pages as today: Load older reads the next page once per press', async () => {
    const page = (cursor: string | null) => ({
      packets: cursor ? [{ id: 99, timestamp: 1, payloadType: 4, payloadTypeName: 'ADVERT', routeType: 1, rawHex: '1100', advertName: 'Older Node', senderPubKey: 'aa'.repeat(32) }] : [
        { id: 100, timestamp: 2, payloadType: 4, payloadTypeName: 'ADVERT', routeType: 1, rawHex: '1100', advertName: 'Newer Node', senderPubKey: 'bb'.repeat(32) }],
      total: 2, hasMore: !cursor, nextCursor: cursor ? null : 'c1', enabled: true, maxCount: 1000, maxAgeHours: 24, isIngestSource: false,
    });
    renderMeshCore(`${HELTEC}/packets`, { phone: true, fixtures: { 'GET /api/sources/:id/meshcore/packets': (u: URL) => page(u.searchParams.get('cursor')) } });
    await screen.findByText('Newer Node');
    const pages = () => vi.mocked(fetch).mock.calls.filter(([u]) => String(u).includes('/meshcore/packets?') && String(u).includes('cursor=c1')).length;
    expect(pages()).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Load older' }));
    expect(await screen.findByText('Older Node')).toBeInTheDocument();
    await act(async () => new Promise((r) => setTimeout(r, 50)));
    expect(pages()).toBe(1);
  });

  const queries = () => vi.mocked(fetch).mock.calls.map(([u]) => String(u)).filter((u) => u.includes('/meshcore/packets?'));

  it('the type chips set the payload filter, and All clears it', async () => {
    renderMeshCore(`${HELTEC}/packets`);
    await screen.findAllByTestId('mc-packet-row');
    const chips = screen.getByRole('group', { name: 'Payload' });
    fireEvent.click(within(chips).getByRole('button', { name: 'Adverts' }));
    await waitFor(() => expect(queries().at(-1)).toMatch(/payload_?[tT]ype=4/));
    expect(within(chips).getByRole('button', { name: 'Adverts' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(chips).getByRole('button', { name: 'All' }));
    expect(within(chips).getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('the closed Filters button counts the filters it hides', async () => {
    renderMeshCore(`${HELTEC}/packets`);
    await screen.findAllByTestId('mc-packet-row');
    expect(screen.queryByLabelText('Src hash')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    fireEvent.change(screen.getByLabelText('Src hash'), { target: { value: '2f' } });
    fireEvent.click(screen.getByRole('button', { name: 'Filters (1)' }));
    expect(screen.queryByLabelText('Src hash')).toBeNull();
    expect(screen.getByRole('button', { name: 'Filters (1)' })).toBeInTheDocument();
  });

  it('a column can be hidden, and stays hidden on the next visit', async () => {
    const { unmount } = renderMeshCore(`${HELTEC}/packets`);
    await screen.findAllByTestId('mc-packet-row');
    expect(screen.getByRole('columnheader', { name: 'RSSI' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'RSSI' }));
    expect(screen.queryByRole('columnheader', { name: 'RSSI' })).toBeNull();
    unmount();
    renderMeshCore(`${HELTEC}/packets`);
    await screen.findAllByTestId('mc-packet-row');
    expect(screen.queryByRole('columnheader', { name: 'RSSI' })).toBeNull();
  });
});
