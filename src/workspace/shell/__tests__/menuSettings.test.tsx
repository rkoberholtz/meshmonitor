/**
 * @vitest-environment jsdom
 *
 * Device Configuration in the labelled menu: by default its list sits under
 * the entry, as Channels' does (menuLists.test), and the settings page takes
 * the column's width. Each group folds: the open page's group, Pinned and
 * search results start open, the rest closed. The remote-node picker and the
 * search field come along. Show as a column (the same `workspace.lists`
 * choice) brings the column back; its fold button puts the list back.
 */
import { beforeEach, describe, it, expect } from 'vitest';
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWorkspace, type RenderWorkspaceOptions } from '../../test/renderWorkspace';
import { SOURCE_IDS } from '../../__fixtures__/athens';
import { prefsFixture } from '../../__fixtures__/prefsFixture';
import { meshcoreFixtures } from '../../__fixtures__/meshcore';
import { ToastProvider } from '../../../components/ToastContainer';
import WorkspaceShell from '../WorkspaceShell';
import { LISTS_KEY } from '../useListPlacement';

configure({ asyncUtilTimeout: 8000 });

const G2 = `/source/${SOURCE_IDS.g2}`;
const HELTEC = `/source/${SOURCE_IDS.heltec}`;

function renderShell(route: string, { prefs = {}, ...opts }: RenderWorkspaceOptions & { prefs?: Record<string, unknown> } = {}) {
  const store = prefsFixture({ 'workspace.navigation': 'menu', ...prefs });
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
/** The settings list, wherever it is. */
const settingsIn = async (where: HTMLElement) => within(where).findByRole('navigation', { name: 'Settings' });
const group = (where: HTMLElement, name: string) => within(where).getByRole('button', { name: new RegExp(`^${name}`) });

beforeEach(() => localStorage.clear());

describe('Device Configuration in the menu', () => {
  it('lists the settings under the entry by default, with no column beside the menu', async () => {
    renderShell(`${G2}/settings/lora`);
    const list = await settingsIn(await menu());
    expect(await within(list).findByRole('link', { name: /^LoRa/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('complementary', { name: 'Station G2' })).toBeNull();
    expect(within(await menu()).getByRole('link', { name: /^Device Configuration/ })).toHaveAttribute('aria-current', 'true');
    const shell = document.querySelector('[data-workspace-shell]') as HTMLElement;
    expect(shell.style.getPropertyValue('--ws-frame-width')).toContain('232px');
  });

  it('opens the open page’s group and folds the others', async () => {
    renderShell(`${G2}/settings/lora`);
    const list = await settingsIn(await menu());
    await within(list).findByRole('link', { name: /^LoRa/ });
    expect(group(list, 'Radio')).toHaveAttribute('aria-expanded', 'true');
    const security = group(list, 'Security and privacy');
    expect(security).toHaveAttribute('aria-expanded', 'false');
    expect(within(list).queryByRole('link', { name: /^Keys and admin access/ })).toBeNull();
    fireEvent.click(security);
    expect(security).toHaveAttribute('aria-expanded', 'true');
    expect(within(list).getByRole('link', { name: /^Keys and admin access/ })).toBeInTheDocument();
  });

  it('keeps the search field, and shows every match whatever is folded', async () => {
    renderShell(`${G2}/settings/lora`);
    const list = await settingsIn(await menu());
    await within(list).findByRole('link', { name: /^LoRa/ });
    fireEvent.change(within(await menu()).getByRole('searchbox'), { target: { value: 'keys' } });
    expect(await within(await menu()).findByRole('link', { name: /^Keys and admin access/ })).toBeInTheDocument();
  });

  it('Show as a column brings the column back; its fold button puts the list back', async () => {
    const store = renderShell(`${G2}/settings/lora`);
    await settingsIn(await menu());
    fireEvent.click(within(await menu()).getByRole('button', { name: 'Show as a column' }));
    const pane = await screen.findByRole('complementary', { name: 'Station G2' });
    expect(await settingsIn(pane)).toBeInTheDocument();
    expect(within(await menu()).queryByRole('navigation', { name: 'Settings' })).toBeNull();
    await waitFor(() => expect(store.puts).toContainEqual([LISTS_KEY, 'column']));
    fireEvent.click(within(pane).getByRole('button', { name: 'Fold into the menu' }));
    expect(await settingsIn(await menu())).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Station G2' })).toBeNull());
  });

  it('keeps the column for whoever chose it', async () => {
    renderShell(`${G2}/settings/lora`, { prefs: { [LISTS_KEY]: 'column' } });
    expect(await screen.findByRole('complementary', { name: 'Station G2' })).toBeInTheDocument();
    expect(within(await menu()).queryByRole('navigation', { name: 'Settings' })).toBeNull();
  });

  it('a MeshCore device’s settings go in the menu too', async () => {
    renderShell(`${HELTEC}/settings`, { fixtures: meshcoreFixtures({ writes: [] }) });
    expect(await settingsIn(await menu())).toBeInTheDocument();
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  it('the slim menu keeps the settings over the page, as before', async () => {
    renderShell(`${G2}/settings/lora`, { width: 900 });
    await menu();
    expect(within(await menu()).queryByRole('navigation', { name: 'Settings' })).toBeNull();
  });
});
