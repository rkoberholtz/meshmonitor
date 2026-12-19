/**
 * @vitest-environment jsdom
 *
 * What the settings list says beside its categories: how many radio edits each
 * holds in the save queue, and which modules are on. The desktop sidebar is
 * drawn by the shell outside the frame that owns the configuration, so the
 * frame publishes both to a store the list reads. A remote node's list shows
 * neither for this radio. Also the page header's Reload and Import or export.
 */
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { clearRemote } from '../remote/remoteTargetStore';
import { SOURCE_IDS } from '../../__fixtures__/athens';
import { g2, renderSettings } from './renderSettings';
import { reloadFixtures } from './maintenanceFixtures';
import { remoteFixtures } from './remoteFixtures';

vi.mock('../../../contexts/WebSocketContext', async (orig) => ({
  ...(await orig<object>()),
  WebSocketProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('../../../App', async () => ({ default: (await import('../../__tests__/pageStub')).pageStub('app') }));

beforeEach(() => clearRemote(SOURCE_IDS.g2));

const T = { timeout: 10_000 };
const sidebar = () => screen.getByRole('navigation', { name: 'Settings' });
const row = (name: RegExp) => within(sidebar()).getByRole('link', { name });
const editsIn = (el: HTMLElement) => within(el).queryByText(/^\d+ edits?$/);
const bar = () => screen.findByRole('region', { name: 'Unsaved radio changes' }, T);

async function editHops() {
  const hops = await screen.findByLabelText('Hop Limit', {}, T);
  await waitFor(() => expect(hops).toHaveValue(3));
  fireEvent.change(hops, { target: { value: '5' } });
  await bar();
}

describe('what the settings list says beside its categories', () => {
  it('a queued category says how many edits it holds', async () => {
    renderSettings(`${g2}/settings/lora`);
    await editHops();
    await waitFor(() => expect(editsIn(row(/^LoRa/))).toHaveTextContent('1 edit'));
    expect(editsIn(row(/^Node Identity/))).toBeNull();
  });

  it('the count goes after Discard', async () => {
    renderSettings(`${g2}/settings/lora`);
    await editHops();
    await waitFor(() => expect(editsIn(row(/^LoRa/))).not.toBeNull());
    fireEvent.click(within(await bar()).getByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(within(sidebar()).queryByText(/^\d+ edits?$/)).toBeNull());
  });

  it('lists what the Device group holds without opening it, edits included', async () => {
    renderSettings(`${g2}/settings/device/position`);
    fireEvent.change(await screen.findByLabelText('Position Broadcast Interval (seconds)', {}, T), { target: { value: '1200' } });
    await bar();
    fireEvent.click(row(/^LoRa/));
    await screen.findByLabelText('Hop Limit', {}, T);
    for (const name of [/^Position/, /^Power/, /^Display/, /^Network/]) expect(row(name)).toBeInTheDocument();
    expect(editsIn(row(/^Position/))).toHaveTextContent('1 edit');
  });

  it('lists the modules that are on, and the open one even when it is off', async () => {
    renderSettings(`${g2}/settings/lora`);
    await screen.findByLabelText('Hop Limit', {}, T);
    await waitFor(() => expect(row(/^Modules/)).toHaveTextContent(/\d+ on/));
    const group = row(/^Modules/);
    const on = within(sidebar()).getAllByRole('link').filter((a) => /\/settings\/modules\//.test(a.getAttribute('href')!));
    expect(on.length).toBeGreaterThan(0);
    expect(group).toHaveTextContent(`${on.length} on`);
    for (const a of on) expect(a).toHaveTextContent(/On$/);
    expect(within(sidebar()).queryByRole('link', { name: /^Range Test/ })).toBeNull();
    fireEvent.click(group);
    fireEvent.click(await within(screen.getByRole('main')).findByRole('link', { name: /^Range Test/ }, T));
    await waitFor(() => expect(row(/^Range Test/)).toHaveTextContent(/Off$/));
  });

  it('Reload asks the radio once, on a press', async () => {
    renderSettings(`${g2}/settings/lora`, { fixtures: reloadFixtures() });
    await screen.findByLabelText('Hop Limit', {}, T);
    const writes = () => vi.mocked(globalThis.fetch).mock.calls.filter(([, init]) => (init?.method ?? 'GET') !== 'GET').map(([u]) => String(u));
    expect(writes()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Reload Config' }));
    await waitFor(() => expect(writes().filter((u) => u.includes('/api/nodes/refresh'))).toHaveLength(1));
  });

  it('Reload waits while edits are unsaved, which it would overwrite', async () => {
    renderSettings(`${g2}/settings/lora`);
    await editHops();
    expect(screen.getByRole('button', { name: 'Reload Config' })).toBeDisabled();
    fireEvent.click(within(await bar()).getByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Reload Config' })).toBeEnabled());
  });

  it('Import or export leads to Share and import, and to the backups', async () => {
    renderSettings(`${g2}/settings/lora`);
    await screen.findByLabelText('Hop Limit', {}, T);
    fireEvent.click(screen.getByRole('button', { name: 'Import or export' }));
    expect(screen.getByRole('menuitem', { name: 'Device Backup Management' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Configuration Import/Export' }));
    expect(await screen.findByRole('heading', { level: 1, name: /Share and import/ }, T)).toBeInTheDocument();
  });

  it('a remote node shows no edits for this radio', async () => {
    renderSettings(`${g2}/settings/device/position`, { fixtures: remoteFixtures() });
    fireEvent.change(await screen.findByLabelText('Position Broadcast Interval (seconds)', {}, T), { target: { value: '1200' } });
    await waitFor(() => expect(editsIn(row(/^Position/))).not.toBeNull());
    fireEvent.click(screen.getByRole('button', { name: /Configuring/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Configuring' }, T);
    fireEvent.change(within(sheet).getByPlaceholderText('Search for a node...'), { target: { value: 'psy' } });
    fireEvent.click(await within(sheet).findByRole('button', { name: /Psychiko Base/ }, T));
    // The list is now the node's (REMOTE ONLY), with this radio's queue kept underneath.
    await screen.findByText('Remote only', {}, T);
    expect(within(sidebar()).queryByText(/^\d+ edits?$/)).toBeNull();
  });
});
