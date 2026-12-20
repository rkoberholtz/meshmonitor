/**
 * @vitest-environment jsdom
 *
 * Board b-set-d7-server (Task 6.4): the Server sidebar (s13n0's list) beside
 * Notification services, whose page is drawn in full on 18-11 (s13n0). The
 * list follows s13n2's gates and shows only what the user can open.
 */
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expectBoard } from '../../test/boardChecks';
import { grants, renderServer } from './serverHarness';

const sidebar = () => screen.getByRole('complementary', { name: 'Global Settings' });
const entries = () => within(sidebar()).getAllByRole('link').map((a) => a.textContent);
const urls = () => vi.mocked(fetch).mock.calls.map(([u]) => String(u));

/** The board's pages that were split by subject or renamed. */
const STAGED = ['Notification services', 'Security & privacy', 'Backup & maintenance', 'Background jobs', 'Integrations'];

describe('b-set-d7-server', () => {
  it('b-set-d7-server shows the board', async () => {
    const { container } = renderServer('/server/notification-services');
    fireEvent.click(await screen.findByRole('button', { name: 'Test Connection' }));
    await screen.findByText('Connected successfully (42ms)');
    expectBoard('b-set-d7-server', container, { staged: STAGED });
  });

  it('an admin sees every page under what it is about, each a link to it', async () => {
    renderServer('/server/notification-services');
    await screen.findByRole('button', { name: 'Test Connection' });
    const lists = within(sidebar()).getAllByRole('heading', { level: 3 }).map((h) => [
      h.textContent,
      within(within(sidebar()).getByRole('list', { name: h.textContent! })).getAllByRole('link').map((a) => a.textContent),
    ]);
    expect(lists).toEqual([
      ['Basics', ['General', 'Devices', 'Notifications']],
      ['Radio networks', ['Meshtastic', 'MeshCore', 'Reticulum', 'Channel database']],
      ['Map & analysis', ['Map & tiles', 'Map data', 'Mesh health']],
      ['Automation', ['Scripts']],
      ['Access & sharing', ['Privacy & public access', 'Embed', 'Analytics']],
      ['Data', ['Storage & cleanup', 'Backups']],
      ['Connected services', ['Translation', 'ATAK feed']],
    ]);
    expect(within(sidebar()).getByRole('link', { name: 'Notifications' })).toHaveAttribute('aria-current', 'page');
    expect(within(sidebar()).getByRole('link', { name: 'Map & tiles' })).toHaveAttribute('href', '/server/map');
    expect(within(sidebar()).getByRole('link', { name: 'Storage & cleanup' })).toHaveAttribute('href', '/server/storage');
  });

  it('every page in the list opens, under its own name', async () => {
    renderServer('/server/general');
    await screen.findByRole('heading', { level: 1, name: 'General' });
    await waitFor(() => expect(entries()).toHaveLength(18));
    for (const name of entries()) {
      fireEvent.click(within(sidebar()).getByRole('link', { name: name! }));
      expect(await screen.findByRole('heading', { level: 1, name: name! }, { timeout: 5000 })).toBeInTheDocument();
    }
  }, 60000);

  it('a settings viewer sees Privacy & public access (its hosted documents, view only) and Map & tiles; Backup is admins only (#6647)', async () => {
    renderServer('/server/backup', { permissions: grants({ read: true }) });
    await waitFor(() => expect(entries()).toEqual(['Map & tiles', 'Privacy & public access']));
  });

  it('a settings viewer opens Map & tiles from the list, view only', async () => {
    renderServer('/server/backup', { permissions: grants({ read: true }) });
    fireEvent.click(await within(sidebar()).findByRole('link', { name: 'Map & tiles' }));
    expect(await screen.findByText('View only')).toBeInTheDocument();
    expect(await screen.findByDisplayValue('Athens dark (vector)')).toBeDisabled();
  });

  it('settings:write adds the pages with today\'s writer rows', async () => {
    renderServer('/server/backup', { permissions: grants({ write: true }) });
    await waitFor(() => expect(entries()).toEqual(['Meshtastic', 'MeshCore', 'Reticulum', 'Map & tiles', 'Map data', 'Mesh health', 'Privacy & public access', 'Storage & cleanup']));
  });

  it('a group with nothing to open has no heading', async () => {
    renderServer('/server/backup', { permissions: grants({ read: true }) });
    await waitFor(() => expect(entries()).toHaveLength(2));
    expect(within(sidebar()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Map & analysis', 'Access & sharing']);
  });

  it('a direct link to an admin page shows today\'s no-permission state and reads nothing', async () => {
    renderServer('/server/channel-database', { permissions: grants({ write: true }) });
    expect(await screen.findByText("You don't have permission to do this")).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 30));
    expect(urls().some((u) => u.includes('/api/channel-database'))).toBe(false);
  });

  it('desktop /server opens the first category the user can open', async () => {
    renderServer('/server');
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/server/general'));
    renderServer('/server', { permissions: grants({ read: true }) });
    await waitFor(() => expect(screen.getAllByTestId('where').at(-1)).toHaveTextContent('/server/map'));
  });

  it('Find a setting opens settings search, and a hit opens its page', async () => {
    renderServer('/server/general');
    fireEvent.click(await within(sidebar()).findByRole('button', { name: /Find a setting/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Search settings' });
    fireEvent.change(within(sheet).getByRole('combobox'), { target: { value: 'landing' } });
    fireEvent.click(await within(sheet).findByRole('option', { name: /Default Landing Page/ }));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/server/general'));
  });

  it.each([
    ['/server/apprise-server', '/server/notification-services'],
    ['/server/default-source', '/server/devices'],
    ['/server/meshcore-messaging', '/server/meshcore'],
    ['/server/maintenance', '/server/storage'],
    ['/server/system', '/server/backup'],
    ['/server/remote-admin', '/server/meshtastic'],
    ['/server/public-instance', '/server/privacy'],
    ['/server/position-estimation', '/server/map-data'],
    ['/server/auto-enrichment', '/server/mesh-health'],
    ['/server/mesh-issues', '/server/mesh-health'],
    ['/server/coverage', '/server/storage'],
    ['/server/solar', '/server/map-data'],
    ['/server/elevation', '/server/map-data'],
    ['/server/mqtt-root-directory', '/server/meshtastic'],
    ['/server/ducting', '/server/map-data'],
    ['/server/adsb', '/server/map-data'],
    ['/server/meshwars', '/server/meshcore'],
    ['/server/atak-cot', '/server/atak'],
    ['/server/virtual-node-replay', '/server/meshtastic'],
    // Pages the Workspace had before they were split by subject.
    ['/server/security', '/server/privacy'],
    ['/server/background-jobs', '/server/mesh-health'],
    ['/server/background-jobs/solar', '/server/map-data'],
    ['/server/backup/retention', '/server/storage'],
    ['/server/integrations', '/server/translation'],
    ['/server/integrations/adsb', '/server/map-data'],
    ['/server/integrations/elevation', '/server/map-data'],
    ['/server/integrations/meshwars', '/server/meshcore'],
  ])('today\'s section %s lands on %s', async (from, to) => {
    renderServer(from);
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(new RegExp(`^${to}$`)));
  });
});
