/**
 * @vitest-environment jsdom
 *
 * The labelled main menu (`workspace.navigation` = `menu`): it replaces the
 * rail, names every page, and opens a list beside it only where the page has
 * one. At 768–1023 px it is slim, and the list opens over the page.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, it, expect } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWorkspace, type RenderWorkspaceOptions } from '../../test/renderWorkspace';
import { SOURCE_IDS } from '../../__fixtures__/athens';
import { prefsFixture } from '../../__fixtures__/prefsFixture';
import { ToastProvider } from '../../../components/ToastContainer';
import LayoutPage from '../../you/LayoutPage';
import { DEFAULT_NAV_STYLE, setDefaultNavStyleForTests } from '../navStyleDefault';
import WorkspaceShell from '../WorkspaceShell';
import { listFor } from '../deviceTabs';
import { rememberChannel } from '../lastChannel';
import { meshcoreFixtures } from '../../__fixtures__/meshcore';

const G2 = `/source/${SOURCE_IDS.g2}`;
const HELTEC = `/source/${SOURCE_IDS.heltec}`;

function renderMenu(route: string, { prefs = { 'workspace.navigation': 'menu' }, ...opts }: RenderWorkspaceOptions & { prefs?: Record<string, unknown> } = {}) {
  const store = prefsFixture(prefs);
  renderWorkspace(
    <ToastProvider>
      <WorkspaceShell>
        <p>page</p>
      </WorkspaceShell>
    </ToastProvider>,
    { route, ...opts, fixtures: { ...store.fixtures, ...opts.fixtures } },
  );
  return store;
}

const menu = () => screen.findByRole('navigation', { name: 'Main' });
const rail = () => screen.queryByRole('navigation', { name: 'Devices' });

beforeEach(() => localStorage.clear());

describe('the labelled main menu', () => {
  it('names the device and its pages, in the rail’s place', async () => {
    renderMenu(`${G2}/nodes`);
    const nav = await menu();
    expect(rail()).toBeNull();
    expect(within(nav).getByRole('button', { name: /^Station G2, switch device/ })).toBeInTheDocument();
    for (const name of ['Nodes', 'Dashboard', 'Automation']) {
      expect(within(nav).getByRole('link', { name })).toBeInTheDocument();
    }
    expect(within(nav).getByRole('link', { name: 'Nodes' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getAllByRole('link', { current: 'page' })).toHaveLength(1);
    // Nodes has no list, so nothing sits beside the menu.
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  it('counts unread channels and messages on their own rows', async () => {
    renderMenu(`${G2}/nodes`);
    expect(await within(await menu()).findByRole('link', { name: 'Channels, 2 unread' })).toBeInTheDocument();
    expect(within(await menu()).getByRole('link', { name: 'Messages, 1 unread' })).toBeInTheDocument();
  });

  it.each([
    ['channel/0', 'Channels'],
    ['dms', 'Messages'],
  ])('opens the list beside %s and keeps its entry current', async (page, title) => {
    renderMenu(`${G2}/${page}`);
    expect(await screen.findByRole('complementary', { name: title })).toBeInTheDocument();
    expect(within(await menu()).getByRole('link', { name: new RegExp(`^${title}`) })).toHaveAttribute('aria-current', 'page');
  });

  it('switches device', async () => {
    renderMenu(`${G2}/nodes`);
    fireEvent.click(within(await menu()).getByRole('button', { name: /switch device/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Devices' });
    fireEvent.click(within(sheet).getByRole('link', { name: /^Rooftop RAK/ }));
    expect(await screen.findByRole('button', { name: /^Rooftop RAK, switch device/ })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows a card per device on the Overview, and the pages along the top', async () => {
    renderMenu('/overview');
    // The bar first: until the preferences load, the rail has the same name.
    await screen.findByRole('navigation', { name: 'All devices' });
    const cards = screen.getByRole('navigation', { name: 'Devices' });
    expect(await within(cards).findByRole('link', { name: /^All devices.*4 of 5 connected/ })).toHaveAttribute('aria-current', 'true');
    const g2 = within(cards).getByRole('link', { name: /^Station G2/ });
    expect(g2).toHaveAttribute('href', G2);
    await waitFor(() => expect(g2).toHaveTextContent(/Connected.*12/));
    expect(await within(cards).findByRole('link', { name: /^Heltec MeshCore.*, 2 unread/ })).toBeInTheDocument();
    expect(within(cards).getByRole('link', { name: 'Add device' })).toBeInTheDocument();

    const bar = screen.getByRole('navigation', { name: 'All devices' });
    expect(within(bar).getAllByRole('link').map((a) => a.textContent)).toEqual(['Map', 'Messages', 'Telemetry', 'Packets']);
    expect(within(bar).getByRole('link', { name: 'Map' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
  });

  it('leaves room under the bar for pages that scroll with the window', () => {
    // Telemetry and Reports are in normal flow: without this the bar covers their titles.
    const css = readFileSync(resolve('src/workspace/shell/WorkspaceShell.module.css'), 'utf8');
    expect(/\.barred \{([^}]*)\}/.exec(css)?.[1]).toContain('padding-top: var(--app-header-height)');
  });

  it('names the current page on More, and opens others from it, without the install-wide tools', async () => {
    renderMenu('/reports/solar');
    const bar = await screen.findByRole('navigation', { name: 'All devices' });
    expect(within(bar).queryByRole('link', { current: 'page' })).toBeNull();
    fireEvent.click(within(bar).getByRole('button', { name: 'Analysis & Reports' }));
    expect(screen.queryByRole('menuitem', { name: 'Users' })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Dashboard' }));
    expect(await within(bar).findByRole('button', { name: 'Dashboard' })).toBeInTheDocument();
  });

  it('keeps device management from viewers who are not admins', async () => {
    renderMenu('/overview', { permissions: { isAdmin: false, bySource: { [SOURCE_IDS.g2]: { nodes: { read: true, write: false } } } } } as RenderWorkspaceOptions);
    // The bar first: until the preferences load, the rail has the same name.
    await screen.findByRole('navigation', { name: 'All devices' });
    const cards = screen.getByRole('navigation', { name: 'Devices' });
    await within(cards).findByRole('link', { name: /^Station G2/ });
    expect(within(cards).queryByRole('link', { name: 'Add device' })).toBeNull();
    expect(within(cards).queryByRole('link', { name: 'Manage devices' })).toBeNull();
    expect(within(cards).queryByRole('link', { name: /^Rooftop RAK/ })).toBeNull();
  });

  it('keeps the settings list beside the menu', async () => {
    renderMenu(`${G2}/settings`);
    await menu();
    expect(await screen.findByRole('complementary', { name: 'Station G2' })).toBeInTheDocument();
  });

  it('leaves out what the viewer may not open', async () => {
    renderMenu(`${G2}/nodes`, { permissions: { isAdmin: false, bySource: { [SOURCE_IDS.g2]: { nodes: { read: true, write: false } } } } } as RenderWorkspaceOptions);
    const nav = await menu();
    await within(nav).findByRole('link', { name: 'Nodes' });
    expect(within(nav).queryByRole('link', { name: /^Messages/ })).toBeNull();
    expect(within(nav).queryByRole('link', { name: 'Security' })).toBeNull();
  });

  it.each([
    ['/overview/automations', 'Automation Engine'],
    ['/automations/r1', 'Automation Engine'],
    ['/overview/users', 'Users'],
    ['/users', 'Users'],
    ['/overview/audit', 'Audit Log'],
  ])('keeps %s in Global Settings, beside the device’s menu', async (route, name) => {
    localStorage.setItem('mm.workspace.lastDevice', SOURCE_IDS.g2);
    renderMenu(route);
    const nav = await menu();
    expect(within(nav).getByRole('button', { name: /^Station G2, switch device/ })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Global Settings' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).queryByRole('link', { name })).toBeNull();
    const list = await screen.findByRole('complementary', { name: 'Global Settings' });
    expect(within(list).getAllByRole('link', { current: 'page' }).map((a) => a.textContent)).toEqual([name]);
  });

  it('offers Global Settings to a viewer who can only open one of its tools', async () => {
    renderMenu('/overview/automations', { permissions: { isAdmin: false, global: { automations: { read: true, write: false } } } } as RenderWorkspaceOptions);
    expect(within(await menu()).getByRole('link', { name: 'Global Settings' })).toBeInTheDocument();
    const list = await screen.findByRole('complementary', { name: 'Global Settings' });
    expect(within(list).getAllByRole('link').map((a) => a.textContent)).toEqual(['Automation Engine']);
  });

  it('opens the device list at its own side, devices only, with the Overview above it in the menu', async () => {
    renderMenu(`${G2}/nodes`);
    const overview = within(await menu()).getByRole('link', { name: 'Overview' });
    const button = within(await menu()).getByRole('button', { name: /switch device/ });
    expect(overview).toHaveAttribute('href', '/overview');
    expect(overview.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(button);
    const list = await screen.findByRole('dialog', { name: 'Devices' });
    expect(list).toHaveAttribute('data-side', 'left');
    expect(within(list).queryByRole('link', { name: /^Overview/ })).toBeNull();
  });

  it('is slim at 768–1023 px, and an item with a list opens it over the page', async () => {
    renderMenu(`${G2}/nodes`, { width: 820 });
    const nav = await menu();
    expect(rail()).toBeNull();
    expect(nav).toHaveAttribute('data-slim');
    expect(within(nav).getByText('Dashboard')).toBeInTheDocument();
    expect(screen.queryByRole('complementary')).toBeNull();
    const channels = within(nav).getByRole('link', { name: /^Channels/ });
    fireEvent.click(channels);
    expect(await screen.findByRole('complementary', { name: 'Channels' })).toBeInTheDocument();
    expect(channels).toHaveAttribute('aria-expanded', 'true');
    // Pressed again it closes, and Escape closes it too, back to the item.
    fireEvent.click(channels);
    expect(screen.queryByRole('complementary')).toBeNull();
    fireEvent.click(channels);
    expect(await screen.findByRole('complementary', { name: 'Channels' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(channels).toHaveFocus();
    // A page without a list closes it.
    fireEvent.click(channels);
    fireEvent.click(within(nav).getByRole('link', { name: 'Dashboard' }));
    await waitFor(() => expect(screen.queryByRole('complementary')).toBeNull());
  });

  it('slim: a MeshCore device’s Channels opens its list over the page', async () => {
    renderMenu(`${HELTEC}/nodes`, { width: 820, fixtures: meshcoreFixtures({ writes: [] }) });
    const channels = await within(await menu()).findByRole('link', { name: /^Channels/ });
    await waitFor(() => expect(channels).toHaveAttribute('href', `${HELTEC}/channel/0`));
    fireEvent.click(channels);
    expect(await screen.findByRole('complementary', { name: 'Channels' })).toBeInTheDocument();
  });

  it('slim: lists the all-devices pages on the Overview', async () => {
    renderMenu('/overview/packets', { width: 820 });
    const nav = await menu();
    expect(within(nav).getByRole('link', { name: 'Unified Packets' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('button', { name: /^Devices, switch device/ })).toBeInTheDocument();
  });

  it('is what a viewer who never chose gets', async () => {
    setDefaultNavStyleForTests(DEFAULT_NAV_STYLE);
    renderMenu(`${G2}/nodes`, { prefs: {} });
    expect(await menu()).toBeInTheDocument();
    expect(rail()).toBeNull();
  });

  it('gives way to the rail for whoever chose the device icons', async () => {
    renderMenu(`${G2}/nodes`, { prefs: { 'workspace.navigation': 'icons' } });
    expect(await screen.findByRole('navigation', { name: 'Devices' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
  });

  it('is not on the phone', async () => {
    renderMenu(`${G2}/nodes`, { phone: true });
    await screen.findByRole('navigation', { name: 'Tabs' });
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
  });

  it('starts from the last known choice, before the preferences load', () => {
    localStorage.setItem('mm.workspace.navigation', 'menu');
    renderMenu(`${G2}/nodes`);
    expect(rail()).toBeNull();
  });

  it('is chosen on You › Layout, and takes effect at once', async () => {
    const store = prefsFixture();
    renderWorkspace(
      <ToastProvider>
        <WorkspaceShell>
          <LayoutPage />
        </WorkspaceShell>
      </ToastProvider>,
      { route: '/you/layout', fixtures: store.fixtures },
    );
    const select = await screen.findByRole('combobox', { name: 'Navigation' });
    await waitFor(() => expect(select).toBeEnabled());
    fireEvent.change(select, { target: { value: 'menu' } });
    expect(await menu()).toBeInTheDocument();
    await waitFor(() => expect(store.puts).toContainEqual(['workspace.navigation', 'menu']));
  });
});

describe('a MeshCore device’s menu', () => {
  const renderMc = (page: string, opts: Parameters<typeof renderMenu>[1] = {}) =>
    renderMenu(`${HELTEC}/${page}`, { ...opts, fixtures: { ...meshcoreFixtures({ writes: [] }), ...opts.fixtures } });
  const names = (nav: HTMLElement) => within(nav).getAllByRole('link').map((l) => l.textContent!.replace(/\d+$/, ''));

  it('has the Meshtastic menu’s groups and words, with Rooms', async () => {
    renderMc('nodes');
    const nav = await menu();
    await within(nav).findByRole('link', { name: /^Rooms/ });
    expect(within(nav).getByRole('heading', { name: 'Monitor' })).toBeInTheDocument();
    expect(within(nav).getByRole('heading', { name: 'Configure' })).toBeInTheDocument();
    expect(names(nav)).toEqual(expect.arrayContaining(['Map', 'Nodes', 'Channels', 'Rooms', 'Messages', 'Dashboard', 'Info', 'Packet Monitor', 'Device Configuration', 'Automation', 'Notifications', 'Security']));
    // Settings are a row, so there is no gear; nothing hides under More tools….
    expect(within(nav).queryByRole('link', { name: 'Settings' })).toBeNull();
    expect(within(nav).queryByRole('button', { name: 'More tools…' })).toBeNull();
    expect(within(nav).getAllByRole('link', { current: 'page' }).map((l) => l.textContent)).toEqual(['Nodes']);
  });

  it.each([
    ['channel/1', 'Channels', 'athens', 'Athens Room'],
    ['room/7c22aa01', 'Rooms', 'Athens Room', 'athens'],
  ])('%s has its list beside it, and only that one', async (page, title, has, hasNot) => {
    renderMc(page);
    // Asked again each time: the rows are drawn anew when the live data replaces the first answer.
    const pane = () => screen.getByRole('complementary', { name: title });
    await waitFor(() => expect(within(pane()).getByRole('link', { name: new RegExp(has) })).toBeInTheDocument(), { timeout: 8000 });
    expect(within(pane()).queryByRole('link', { name: new RegExp(`^#?${hasNot}`) })).toBeNull();
    expect(within(await menu()).getByRole('link', { name: new RegExp(`^${title}`) })).toHaveAttribute('aria-current', 'page');
  });

  it('Channels leads to the channel last open, unless it is gone', async () => {
    rememberChannel(SOURCE_IDS.heltec, 2);
    renderMc('nodes');
    const channels = await within(await menu()).findByRole('link', { name: /^Channels/ });
    await waitFor(() => expect(channels).toHaveAttribute('href', `${HELTEC}/channel/2`));
  });

  it('a remembered channel the device no longer has gives way to the first', async () => {
    rememberChannel(SOURCE_IDS.heltec, 77);
    renderMc('nodes');
    const channels = await within(await menu()).findByRole('link', { name: /^Channels/ });
    await waitFor(() => expect(channels).toHaveAttribute('href', `${HELTEC}/channel/0`));
  });

  it('leaves out what the viewer may not open', async () => {
    renderMc('nodes', { permissions: { isAdmin: false, bySource: { [SOURCE_IDS.heltec]: { nodes: { read: true, write: false }, connection: { read: true, write: false } } } } } as RenderWorkspaceOptions);
    const nav = await menu();
    await within(nav).findByRole('link', { name: 'Info' });
    for (const name of [/^Channels/, /^Rooms/, /^Messages/, 'Packet Monitor', 'Automation', 'Security', 'Device Configuration']) {
      expect(within(nav).queryByRole('link', { name })).toBeNull();
    }
  });
});

describe('listFor', () => {
  it.each([
    ['/source/a/channels', 'channels'],
    ['/source/a/channel/2/beacons', 'channels'],
    ['/source/a/dm/!abc', 'dms'],
    ['/source/a/nodes', null],
    ['/overview/messages', null],
  ])('%s -> %s', (path, list) => expect(listFor(path, 'meshtastic_tcp')).toBe(list));

  it.each([
    ['/source/a/channel/2', 'channels'],
    ['/source/a/room/ab12', 'rooms'],
    ['/source/a/dm/ab12', 'dms'],
    ['/source/a/dms', 'dms'],
    // The re-hosted page still brings its own list.
    ['/source/a/channels', null],
  ])('MeshCore: %s -> %s', (path, list) => expect(listFor(path, 'meshcore')).toBe(list));
});
