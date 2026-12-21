/**
 * @vitest-environment jsdom
 *
 * Channels, Messages and Rooms in the labelled menu: by default the open
 * section's list sits under its entry in the menu, and the page takes the
 * width the column used. "Show as a column" puts the column back for the
 * viewer (the `workspace.lists` preference); the column's fold button puts
 * the list back in the menu. "All conversations…" opens the column for this
 * visit only. Below 1100 px the list is always in the menu; the slim menu
 * (768–1023 px) keeps its own overlay.
 */
import type { ReactNode } from 'react';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { renderWorkspace, type RenderWorkspaceOptions } from '../../test/renderWorkspace';
import { SOURCE_IDS } from '../../__fixtures__/athens';
import { prefsFixture } from '../../__fixtures__/prefsFixture';
import { meshcoreFixtures } from '../../__fixtures__/meshcore';
import { ToastProvider } from '../../../components/ToastContainer';
import WorkspaceShell from '../WorkspaceShell';
import WorkspaceSource from '../../source/WorkspaceSource';
import { LISTS_KEY } from '../useListPlacement';

vi.mock('../../../contexts/WebSocketContext', async (orig) => ({
  ...(await orig<object>()),
  WebSocketProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('../../../App', async () => ({ default: (await import('../../__tests__/pageStub')).pageStub('app') }));

configure({ asyncUtilTimeout: 8000 });

const G2 = `/source/${SOURCE_IDS.g2}`;
const HELTEC = `/source/${SOURCE_IDS.heltec}`;

function renderShell(route: string, { prefs = {}, ...opts }: RenderWorkspaceOptions & { prefs?: Record<string, unknown> } = {}) {
  Element.prototype.scrollIntoView ??= () => {};
  const store = prefsFixture({ 'workspace.navigation': 'menu', ...prefs });
  renderWorkspace(
    <ToastProvider>
      <WorkspaceShell>
        {/* The real device pages: the lists read the device data they load. */}
        <Routes>
          <Route path="source/:sourceId/*" element={<WorkspaceSource />} />
        </Routes>
      </WorkspaceShell>
    </ToastProvider>,
    { route, ...opts, fixtures: { ...store.fixtures, ...opts.fixtures } },
  );
  return store;
}

const menu = () => screen.findByRole('navigation', { name: 'Main' });
const column = (name: string) => screen.queryByRole('complementary', { name });
/** The list under a menu entry. */
const subList = async (name: string) => within(await menu()).findByRole('list', { name });

beforeEach(() => localStorage.clear());

describe('lists in the menu', () => {
  it('puts the channels under Channels by default, with no column beside the menu', async () => {
    renderShell(`${G2}/channel/0`);
    const list = await subList('Channels');
    expect(await within(list).findByRole('link', { name: /LongFast/ })).toHaveAttribute('aria-current', 'page');
    expect(within(list).getByRole('link', { name: /gauntlet/ })).toBeInTheDocument();
    expect(column('Channels')).toBeNull();
    // The entry itself still leads to Channels and is marked as the section you are in; the channel is the page.
    expect(within(await menu()).getByRole('link', { name: /^Channels/ })).toHaveAttribute('aria-current', 'true');
  });

  it('gives the page the column’s width', async () => {
    renderShell(`${G2}/channel/0`);
    await subList('Channels');
    const shell = document.querySelector('[data-workspace-shell]') as HTMLElement;
    expect(shell.style.getPropertyValue('--ws-frame-width')).toContain('232px');
  });

  it('opens only the section you are in', async () => {
    renderShell(`${G2}/channel/0`);
    await subList('Channels');
    expect(within(await menu()).queryByRole('list', { name: 'Messages' })).toBeNull();
    expect(within(await menu()).getByRole('link', { name: 'Messages, 1 unread' })).toBeInTheDocument();
  });

  it('lists nothing under an entry on a page without a list', async () => {
    renderShell(`${G2}/nodes`);
    await menu();
    expect(within(await menu()).queryByRole('list', { name: 'Channels' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Show as a column' })).toBeNull();
  });

  it('Messages: Message a node, the recent conversations, and All conversations…', async () => {
    renderShell(`${G2}/dms`);
    const list = await subList('Messages');
    expect(within(list).getByRole('link', { name: /Message a node/ })).toHaveAttribute('aria-current', 'page');
    expect(await within(list).findByRole('link', { name: /Kifisia Rooftop/ })).toBeInTheDocument();
    expect(within(list).getByRole('button', { name: 'All conversations…' })).toBeInTheDocument();
    expect(column('Messages')).toBeNull();
  });

  it('All conversations… opens the column for this visit, without saving a choice', async () => {
    const store = renderShell(`${G2}/dms`);
    fireEvent.click(within(await subList('Messages')).getByRole('button', { name: 'All conversations…' }));
    expect(await screen.findByRole('complementary', { name: 'Messages' })).toBeInTheDocument();
    expect(within(await menu()).queryByRole('list', { name: 'Messages' })).toBeNull();
    expect(store.puts.filter(([k]) => k === LISTS_KEY)).toEqual([]);
    // Leaving for another list puts it back in the menu.
    fireEvent.click(within(await menu()).getByRole('link', { name: /^Channels/ }));
    expect(await subList('Channels')).toBeInTheDocument();
    expect(column('Messages')).toBeNull();
    expect(column('Channels')).toBeNull();
  });

  it('Show as a column saves the choice and opens the column; its fold button puts the list back', async () => {
    const store = renderShell(`${G2}/channel/0`);
    await subList('Channels');
    fireEvent.click(within(await menu()).getByRole('button', { name: 'Show as a column' }));
    const pane = await screen.findByRole('complementary', { name: 'Channels' });
    expect(within(await menu()).queryByRole('list', { name: 'Channels' })).toBeNull();
    await waitFor(() => expect(store.puts).toContainEqual([LISTS_KEY, 'column']));
    fireEvent.click(within(pane).getByRole('button', { name: 'Fold into the menu' }));
    expect(await subList('Channels')).toBeInTheDocument();
    await waitFor(() => expect(column('Channels')).toBeNull());
    await waitFor(() => expect(store.puts).toContainEqual([LISTS_KEY, 'menu']));
  });

  it('keeps the column for whoever chose it', async () => {
    renderShell(`${G2}/channel/0`, { prefs: { [LISTS_KEY]: 'column' } });
    expect(await screen.findByRole('complementary', { name: 'Channels' })).toBeInTheDocument();
    expect(within(await menu()).queryByRole('list', { name: 'Channels' })).toBeNull();
  });

  it('below 1100 px the list stays in the menu, whatever was chosen', async () => {
    renderShell(`${G2}/channel/0`, { prefs: { [LISTS_KEY]: 'column' }, width: 1050 });
    expect(await subList('Channels')).toBeInTheDocument();
    expect(column('Channels')).toBeNull();
    expect(within(await menu()).queryByRole('button', { name: 'Show as a column' })).toBeNull();
  });

  it('the arrow hides the list under the entry, which then shows the unread count', async () => {
    renderShell(`${G2}/channel/0`);
    await within(await subList('Channels')).findByRole('link', { name: /LongFast/ });
    const hide = within(await menu()).getByRole('button', { name: 'Hide channels' });
    expect(hide).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(hide);
    expect(within(await menu()).queryByRole('list', { name: 'Channels' })).toBeNull();
    expect(within(await menu()).getByRole('link', { name: 'Channels, 2 unread' })).toBeInTheDocument();
    fireEvent.click(within(await menu()).getByRole('button', { name: 'Show channels' }));
    expect(await subList('Channels')).toBeInTheDocument();
  });

  it('a MeshCore device lists its channels in the menu too', async () => {
    renderShell(`${HELTEC}/channel/0`, { fixtures: meshcoreFixtures() });
    const list = await subList('Channels');
    await waitFor(() => expect(within(list).getAllByRole('link').length).toBeGreaterThan(0));
    expect(column('Channels')).toBeNull();
  });

  it('the slim menu keeps its overlay and lists nothing under the entry', async () => {
    renderShell(`${G2}/channel/0`, { width: 900 });
    await menu();
    expect(within(await menu()).queryByRole('list', { name: 'Channels' })).toBeNull();
  });
});
