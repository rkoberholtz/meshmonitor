/**
 * @vitest-environment jsdom
 *
 * The phone side of the labelled menu (`workspace.navigation` = `menu`): five
 * page tabs, the More page, and the channel picker in a channel's title.
 */
import type { ReactNode } from 'react';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { renderWorkspace, type RenderWorkspaceOptions } from '../../test/renderWorkspace';
import { SOURCE_IDS } from '../../__fixtures__/athens';
import { prefsFixture } from '../../__fixtures__/prefsFixture';
import { ToastProvider } from '../../../components/ToastContainer';
import WorkspaceSource from '../../source/WorkspaceSource';
import LayoutPage from '../../you/LayoutPage';
import { lastChannel, rememberChannel } from '../lastChannel';
import MorePage from '../MorePage';
import WorkspaceShell from '../WorkspaceShell';

vi.mock('../../../contexts/WebSocketContext', async (orig) => ({
  ...(await orig<object>()),
  WebSocketProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('../../../App', async () => ({ default: (await import('../../__tests__/pageStub')).pageStub('app') }));

configure({ asyncUtilTimeout: 8000 });
const G2 = `/source/${SOURCE_IDS.g2}`;

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>;
}

function renderPhone(route: string, { prefs = { 'workspace.navigation': 'menu' }, real, ...opts }: RenderWorkspaceOptions & { prefs?: Record<string, unknown>; real?: boolean } = {}) {
  Element.prototype.scrollIntoView ??= () => {};
  const store = prefsFixture(prefs);
  renderWorkspace(
    <ToastProvider>
      <WorkspaceShell>
        <Where />
        <Routes>
          <Route path="you/more" element={<MorePage />} />
          <Route path="you/layout" element={<LayoutPage />} />
          {real && <Route path="source/:sourceId/*" element={<WorkspaceSource />} />}
          <Route path="*" element={<p>page</p>} />
        </Routes>
      </WorkspaceShell>
    </ToastProvider>,
    { route, phone: true, ...opts, fixtures: { ...store.fixtures, ...opts.fixtures } },
  );
  return store;
}

const tabs = () => screen.findByRole('navigation', { name: 'Tabs' });
const names = (el: HTMLElement) => within(el).getAllByRole('link').map((a) => a.textContent?.replace(/^\d+\+?/, ''));
const current = (el: HTMLElement) => within(el).getAllByRole('link').filter((a) => a.getAttribute('aria-current')).map((a) => a.textContent?.replace(/^\d+\+?/, ''));

beforeEach(() => localStorage.clear());

describe('the page tabs', () => {
  it('are Map, Channels, Messages, Dashboard and More, with unread on their own tab', async () => {
    renderPhone(`${G2}/map`);
    await screen.findByRole('link', { name: 'Channels, 2 unread' });
    const bar = await tabs();
    expect(names(bar)).toEqual(['Map', 'Channels', 'Messages', 'Dashboard', 'More']);
    expect(within(bar).getByRole('link', { name: 'Messages, 1 unread' })).toHaveAttribute('href', `${G2}/dms`);
    expect(within(bar).getByRole('link', { name: 'Map' })).toHaveAttribute('href', `${G2}/map`);
  });

  it.each([
    ['map', 'Map'],
    ['channel/2', 'Channels'],
    ['dm/!abc', 'Messages'],
    ['dashboard', 'Dashboard'],
    ['nodes', 'More'],
    ['settings/lora', 'More'],
  ])('light one tab on %s: %s', async (page, name) => {
    renderPhone(`${G2}/${page}`);
    await screen.findByRole('link', { name: 'Channels, 2 unread' });
    expect(current(await tabs())).toEqual([name]);
  });

  it('Channels opens the channel last open, else the first readable one', async () => {
    rememberChannel(SOURCE_IDS.g2, 2);
    renderPhone(`${G2}/map`);
    expect(await screen.findByRole('link', { name: 'Channels, 2 unread' })).toHaveAttribute('href', `${G2}/channel/2`);
    expect(lastChannel(SOURCE_IDS.heltec)).toBeNull();
  });

  it('leave out what the viewer may not open', async () => {
    renderPhone(`${G2}/nodes`, { permissions: { isAdmin: false, bySource: { [SOURCE_IDS.g2]: { nodes: { read: true, write: false }, channel_3: { read: true, write: false } } } } } as RenderWorkspaceOptions);
    const channels = await screen.findByRole('link', { name: /^Channels/ });
    expect(channels).toHaveAttribute('href', `${G2}/channel/3`);
    expect(names(await tabs())).toEqual(['Map', 'Channels', 'More']);
  });

  it('a MeshCore device lists its channels on its Home, which lights Channels', async () => {
    renderPhone(`/source/${SOURCE_IDS.heltec}`);
    expect(await screen.findByRole('link', { name: /^Channels/ })).toHaveAttribute('href', `/source/${SOURCE_IDS.heltec}`);
    expect(current(await tabs())).toEqual(['Channels']);
  });

  it('a Reticulum device has no Channels or Dashboard tab', async () => {
    renderPhone(`/source/${SOURCE_IDS.rns}`);
    await screen.findByRole('link', { name: /^Map/ });
    expect(names(await tabs())).toEqual(['Map', 'Messages', 'More']);
  });

  it('without the preference, Home, DMs, Activity and You stay', async () => {
    renderPhone(`${G2}/nodes`, { prefs: {} });
    expect(names(await tabs())).toEqual(['Home', 'DMs', 'Activity', 'You']);
  });

  it('are chosen on You › Layout, and take effect at once', async () => {
    const store = renderPhone('/you/layout', { prefs: {} });
    const select = await screen.findByRole('combobox', { name: 'Navigation' });
    await waitFor(() => expect(select).toBeEnabled());
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Home tab', 'Page tabs']);
    fireEvent.change(select, { target: { value: 'menu' } });
    await waitFor(async () => expect(names(await tabs())).toContain('More'));
    expect(store.puts).toContainEqual(['workspace.navigation', 'menu']);
  });
});

describe('More', () => {
  it('names the device and lists every page without a tab, in groups', async () => {
    localStorage.setItem('mm.workspace.lastDevice', SOURCE_IDS.g2);
    renderPhone('/you/more');
    const monitor = await screen.findByRole('region', { name: 'Monitor' });
    expect(await screen.findByText(/^Station G2 · Connected$/)).toBeInTheDocument();
    expect(within(monitor).getByRole('link', { name: 'Nodes' })).toHaveAttribute('href', `${G2}/nodes`);
    expect(within(monitor).getByRole('link', { name: 'Device home' })).toHaveAttribute('href', G2);
    expect(within(monitor).getByRole('link', { name: /Activity/ })).toHaveAttribute('href', `${G2}/activity`);
    const configure = screen.getByRole('region', { name: 'Configure' });
    for (const name of ['Automation', 'Security']) expect(within(configure).getByRole('link', { name })).toBeInTheDocument();
    // Automation Engine, Users and Audit Log are in Global Settings.
    expect(screen.queryByRole('link', { name: 'Users' })).toBeNull();
    expect(within(screen.getByRole('region', { name: 'Account' })).getByRole('link', { name: 'Global Settings' })).toHaveAttribute('href', '/server');
    expect(current(await tabs())).toEqual(['More']);
    // No device is open here, yet its channel unread stays on the tab.
    expect(await within(await tabs()).findByRole('link', { name: 'Channels, 2 unread' })).toBeInTheDocument();
  });

  it.each([
    ['MeshCore', SOURCE_IDS.heltec, ['packets', 'notifications', 'security', 'info']],
    ['Reticulum', SOURCE_IDS.rns, ['dashboard', 'destinations', 'info']],
  ])('lists the pages only a %s device has', async (_type, id, pages) => {
    localStorage.setItem('mm.workspace.lastDevice', id);
    renderPhone('/you/more');
    await screen.findByRole('region', { name: 'Monitor' });
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    for (const page of pages) expect(hrefs).toContain(`/source/${id}/${page}`);
  });

  it('switches device', async () => {
    localStorage.setItem('mm.workspace.lastDevice', SOURCE_IDS.g2);
    renderPhone('/you/more');
    fireEvent.click(await screen.findByRole('button', { name: /^Switch device/ }));
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Devices' })).getByRole('link', { name: /^Rooftop RAK/ }));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(`/source/${SOURCE_IDS.rak}`));
  });

  it('gives a guest Login, and no account or admin pages', async () => {
    renderPhone('/you/more', { anonymous: true } as RenderWorkspaceOptions);
    localStorage.setItem('mm.workspace.navigation', 'menu');
    const account = await screen.findByRole('region', { name: 'Account' });
    fireEvent.click(within(account).getByRole('button', { name: 'Login' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(within(account).queryByRole('link')).toBeNull();
  });

  it('goes to You on a wider screen', async () => {
    renderPhone('/you/more', { phone: false });
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/you$/));
  });
});

describe('the channel title', () => {
  it('switches channel, and the channel is remembered for the tab', async () => {
    renderPhone(`${G2}/channel/0`, { real: true });
    fireEvent.click(await screen.findByRole('button', { name: /, switch channel$/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Channels' });
    // Opened from the title at the top, it drops down from there.
    expect(sheet).toHaveAttribute('data-side', 'top');
    const links = within(sheet).getAllByRole('link');
    expect(links.length).toBeGreaterThan(1);
    const to = links[1].getAttribute('href')!;
    fireEvent.click(links[1]);
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(to));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(lastChannel(SOURCE_IDS.g2)).toBe(Number(to.split('/').pop()));
  });

  it('keeps Back and a plain title with the Home tab', async () => {
    renderPhone(`${G2}/channel/0`, { real: true, prefs: {} });
    expect(await screen.findByRole('link', { name: 'Back' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /, switch channel$/ })).toBeNull();
  });
});
