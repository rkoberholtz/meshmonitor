/**
 * @vitest-environment jsdom
 *
 * The labelled main menu (`workspace.navigation` = `menu`): it replaces the
 * rail, names every page, and opens a list beside it only where the page has
 * one. At 768–1023 px it is slim, and the list opens over the page.
 */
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
/** Lists in a column beside the menu (useListPlacement); the default is under their entry, in menuLists.test. */
const COLUMN = { 'workspace.navigation': 'menu', 'workspace.lists': 'column' };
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

  it.each([`${G2}/nodes`, '/overview'])('puts Overview at the foot, just above Global Settings (%s)', async (route) => {
    renderMenu(route);
    const nav = await menu();
    const links = within(nav).getAllByRole('link');
    const at = links.findIndex((a) => a.textContent === 'Overview');
    expect(links[at + 1]).toHaveAccessibleName('Global Settings');
    // Nothing comes before the device switcher.
    expect(nav.firstElementChild).toBe(within(nav).getByRole('button', { name: /switch device/ }));
  });

  it('puts Dashboard at the top of a device’s Monitor list', async () => {
    renderMenu(`${G2}/nodes`);
    const pages = within(await menu()).getByRole('list', { name: 'Monitor' });
    expect(within(pages).getAllByRole('link')[0]).toHaveTextContent(/^Dashboard/);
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
    renderMenu(`${G2}/${page}`, { prefs: COLUMN });
    expect(await screen.findByRole('complementary', { name: title })).toBeInTheDocument();
    expect(within(await menu()).getByRole('link', { name: new RegExp(`^${title}`) })).toHaveAttribute('aria-current', 'page');
  });

  it('edges the switcher in the unread colour while another device has something unread', async () => {
    renderMenu(`${G2}/nodes`);
    const button = within(await menu()).getByRole('button', { name: /switch device/ });
    await waitFor(() => expect(button).toHaveAccessibleName(/unread/));
    expect(button).toHaveAttribute('data-unread');
  });

  it('edges each device row in the open list that has something unread, as the switcher is edged', async () => {
    renderMenu(`${G2}/nodes`);
    fireEvent.click(within(await menu()).getByRole('button', { name: /switch device/ }));
    const list = await screen.findByRole('dialog', { name: 'Devices' });
    const row = (name: RegExp) => within(list).getByRole('link', { name });
    await waitFor(() => expect(row(/^Heltec MeshCore.*2 unread/)).toHaveAttribute('data-unread'));
    expect(row(/^Rooftop RAK/)).not.toHaveAttribute('data-unread');
    // The open device shows a check, not its count.
    expect(row(/^Station G2/)).not.toHaveAttribute('data-unread');
  });

  it('leaves the switcher plain on the Overview, where each device row has its own count', async () => {
    renderMenu('/overview');
    const button = within(await menu()).getByRole('button', { name: /switch device/ });
    await within(await menu()).findByRole('link', { name: /^Heltec MeshCore.*2 unread/ });
    expect(button).not.toHaveAttribute('data-unread');
  });

  it('switches device', async () => {
    renderMenu(`${G2}/nodes`);
    fireEvent.click(within(await menu()).getByRole('button', { name: /switch device/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Devices' });
    fireEvent.click(within(sheet).getByRole('link', { name: /^Rooftop RAK/ }));
    expect(await screen.findByRole('button', { name: /^Rooftop RAK, switch device/ })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps the device page’s menu on the Overview: Overview open, All devices in the switcher, the pages by name', async () => {
    renderMenu('/overview');
    const nav = await menu();
    expect(within(nav).getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'true');
    const button = within(nav).getByRole('button', { name: /^All devices, switch device/ });
    await waitFor(() => expect(button).toHaveTextContent('4 of 5 connected'));
    // Each device row has its own unread; the switcher does not add them up here.
    await within(nav).findByRole('link', { name: /^Heltec MeshCore.*2 unread/ });
    expect(button).toHaveAccessibleName('All devices, switch device');
    const pages = within(nav).getByRole('list', { name: 'Monitor' });
    // The most used first, then the rest by name, with nothing folded under More.
    expect(within(pages).getAllByRole('link').map((a) => a.textContent).slice(0, 5)).toEqual(['Dashboard', 'Map', 'Messages', 'Telemetry', 'Packets']);
    expect(within(pages).getAllByRole('link').length).toBeGreaterThan(5);
    expect(within(pages).getByRole('link', { name: 'Map' })).toHaveAttribute('aria-current', 'page');
    expect(within(pages).queryByRole('button', { name: 'More' })).toBeNull();
    expect(within(nav).getAllByRole('link', { current: 'page' })).toHaveLength(1);
    // No bar along the top any more.
    expect(screen.queryByRole('navigation', { name: 'All devices' })).toBeNull();
  });

  it('lists the devices as the switcher does, and opens the same page on one', async () => {
    renderMenu('/overview/map');
    const list = within(await menu()).getByRole('list', { name: 'Devices' });
    const g2 = await within(list).findByRole('link', { name: /^Station G2, Meshtastic · Connected/ });
    await waitFor(() => expect(g2).toHaveAttribute('href', `${G2}/map`));
    expect(g2).toHaveTextContent('SG');
    expect(await within(list).findByRole('link', { name: /^Heltec MeshCore, MeshCore · Connected, 2 unread/ })).toBeInTheDocument();
    expect(within(list).getByRole('link', { name: 'Add device' })).toHaveAttribute('href', '/server/devices?add=1');
  });

  it('lists every all-devices page by name, the open one current, without the install-wide tools', async () => {
    renderMenu('/reports/solar');
    const pages = within(await menu()).getByRole('list', { name: 'Monitor' });
    expect(within(pages).getByRole('link', { name: 'Analysis & Reports' })).toHaveAttribute('aria-current', 'page');
    expect(within(pages).getByRole('link', { name: 'Map Analysis' })).toBeInTheDocument();
    expect(within(pages).queryByRole('button', { name: /More/ })).toBeNull();
    expect(within(pages).queryByRole('link', { name: 'Users' })).toBeNull();
  });

  it('keeps device management from viewers who are not admins', async () => {
    renderMenu('/overview', { permissions: { isAdmin: false, bySource: { [SOURCE_IDS.g2]: { nodes: { read: true, write: false } } } } } as RenderWorkspaceOptions);
    const list = within(await menu()).getByRole('list', { name: 'Devices' });
    await within(list).findByRole('link', { name: /^Station G2/ });
    expect(within(list).queryByRole('link', { name: 'Add device' })).toBeNull();
    expect(within(list).queryByRole('link', { name: /^Rooftop RAK/ })).toBeNull();
  });

  it('keeps the settings list beside the menu for whoever keeps lists in a column', async () => {
    renderMenu(`${G2}/settings`, { prefs: COLUMN });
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

  it('opens the device list at its own side, devices only, with the Overview below it in the menu', async () => {
    renderMenu(`${G2}/nodes`);
    const overview = within(await menu()).getByRole('link', { name: 'Overview' });
    const button = within(await menu()).getByRole('button', { name: /switch device/ });
    expect(overview).toHaveAttribute('href', '/overview');
    expect(overview.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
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
    expect(within(nav).getByRole('link', { name: 'Packets' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Map Analysis' })).toBeInTheDocument();
    expect(within(nav).getByRole('button', { name: /^All devices, switch device/ })).toBeInTheDocument();
    // The slim menu has no room for the device rows: the switcher has them.
    expect(within(nav).queryByRole('list', { name: 'Devices' })).toBeNull();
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
    const pages = within(nav).getByRole('list', { name: 'Monitor' });
    expect(within(pages).getAllByRole('link')[0]).toHaveTextContent(/^Dashboard/);
    // Settings are a row, so there is no gear; nothing hides under More tools….
    expect(within(nav).queryByRole('link', { name: 'Settings' })).toBeNull();
    expect(within(nav).queryByRole('button', { name: 'More tools…' })).toBeNull();
    expect(within(nav).getAllByRole('link', { current: 'page' }).map((l) => l.textContent)).toEqual(['Nodes']);
  });

  it.each([
    ['channel/1', 'Channels', 'athens', 'Athens Room'],
    ['room/7c22aa01', 'Rooms', 'Athens Room', 'athens'],
  ])('%s has its list beside it, and only that one', async (page, title, has, hasNot) => {
    renderMc(page, { prefs: COLUMN });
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
