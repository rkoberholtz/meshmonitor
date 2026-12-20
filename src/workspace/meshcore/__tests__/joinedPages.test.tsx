/**
 * @vitest-environment jsdom
 *
 * MeshCore pages that hold more than one section: one save bar for the page,
 * each changed part saved by its own request, one after the other; and each
 * part under the grant its section has.
 */
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { SOURCE_IDS } from '../../__fixtures__/athens';
import { HELTEC, renderMeshCore } from './renderMeshCore';

vi.mock('../../../contexts/WebSocketContext', async (orig) => (await import('./mocks')).wsMock(orig));

const tails = (log: { writes: Array<{ path: string }> }) => log.writes.map((w) => w.path.split('/meshcore/')[1]);
const pause = () => act(async () => new Promise((r) => setTimeout(r, 50)));
const bars = () => screen.queryAllByRole('button', { name: 'Discard' });
const part = (name: string) => within(screen.getByRole('region', { name }));

async function editBoth() {
  fireEvent.change(await screen.findByLabelText('Bandwidth (kHz)'), { target: { value: '250' } });
  fireEvent.click(part('TX power').getByRole('button', { name: 'Increase' }));
}

describe('a joined page has one save bar', () => {
  it('lists both parts\' changes; Save sends each part\'s request once, the second after the first is answered', async () => {
    let answer: () => void = () => {};
    const gate = new Promise<void>((r) => { answer = r; });
    const { log } = renderMeshCore(`${HELTEC}/settings/radio`);
    await editBoth();
    expect(await screen.findByText('2 changes in Radio, TX power')).toBeInTheDocument();
    expect(bars()).toHaveLength(1);
    const real = globalThis.fetch;
    const started: string[] = [];
    globalThis.fetch = vi.fn(async (u: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'POST' && String(u).includes('/config/')) {
        started.push(String(u).split('/config/')[1].split('?')[0]);
        if (String(u).includes('/config/radio')) await gate;
      }
      return real(u, init);
    }) as typeof fetch;
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(started).toEqual(['radio']));
    await pause();
    expect(started).toEqual(['radio']);
    await act(async () => answer());
    await waitFor(() => expect(started).toEqual(['radio', 'tx-power']));
    await waitFor(() => expect(tails(log)).toEqual(['config/radio', 'config/tx-power']));
    globalThis.fetch = real;
  });

  it('with one part changed it reads and saves as that part alone', async () => {
    const { log } = renderMeshCore(`${HELTEC}/settings/radio`);
    await screen.findByLabelText('Bandwidth (kHz)');
    fireEvent.click(part('TX power').getByRole('button', { name: 'Increase' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save TX power' }));
    await waitFor(() => expect(tails(log)).toEqual(['config/tx-power']));
  });

  it('Discard puts every part back and sends nothing', async () => {
    const { log } = renderMeshCore(`${HELTEC}/settings/radio`);
    await editBoth();
    fireEvent.click(await screen.findByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(bars()).toHaveLength(0));
    expect(screen.getByLabelText('Bandwidth (kHz)')).toHaveValue('62.5');
    expect(log.writes).toHaveLength(0);
  });

  it('a part that may not be saved yet holds the whole Save', async () => {
    renderMeshCore(`${HELTEC}/settings/name`);
    fireEvent.change(await screen.findByRole('textbox', { name: 'Name' }), { target: { value: 'Heltec Athens' } });
    expect(await screen.findByRole('button', { name: 'Save name' })).toBeEnabled();
    fireEvent.change(screen.getByLabelText('Latitude'), { target: { value: '37.5' } });
    expect(await screen.findByRole('button', { name: 'Save' })).toBeEnabled();
    fireEvent.change(screen.getByLabelText('Longitude'), { target: { value: '999' } });
    expect(await screen.findByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('leaving asks once, with both parts\' changes', async () => {
    renderMeshCore(`${HELTEC}/settings/radio`);
    await editBoth();
    fireEvent.click(screen.getByRole('link', { name: 'Filters' }));
    const sheet = await screen.findByRole('dialog');
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(sheet).toHaveTextContent('Bandwidth (kHz)');
    expect(sheet).toHaveTextContent('Power (dBm)');
  });
});

describe('each part of a page on both sides keeps its own grant', () => {
  const only = (grants: object) => ({ permissions: { bySource: { [SOURCE_IDS.heltec]: { connection: { read: true, write: false }, ...grants } } } });

  it('configuration only: the radio\'s part; settings only: MeshMonitor\'s', async () => {
    const first = renderMeshCore(`${HELTEC}/settings/path-scope`, only({ configuration: { read: true, write: true } }));
    expect(await screen.findByRole('region', { name: 'Path hash & scope' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Regions' })).toBeNull();
    first.unmount();
    renderMeshCore(`${HELTEC}/settings/path-scope`, only({ settings: { read: true, write: true } }));
    expect(await screen.findByRole('region', { name: 'Regions' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Path hash & scope' })).toBeNull();
  });

  it('writing one side leaves the other view only', async () => {
    renderMeshCore(`${HELTEC}/settings/reactions`, only({ configuration: { read: true, write: false }, settings: { read: true, write: true } }));
    await screen.findByRole('region', { name: 'Sender names' });
    for (const s of await part('Reactions').findAllByRole('switch')) expect(s).toBeEnabled();
    for (const s of await part('Sender names').findAllByRole('switch')) expect(s).toBeDisabled();
  });

  it('says on each part where it saves', async () => {
    renderMeshCore(`${HELTEC}/settings/reactions`);
    await screen.findByRole('region', { name: 'Sender names' });
    expect(part('Sender names').getByText('On the radio')).toBeInTheDocument();
    expect(part('Reactions').getByText('In MeshMonitor')).toBeInTheDocument();
    expect(screen.getByText('On the radio and in MeshMonitor')).toBeInTheDocument();
  });
});
