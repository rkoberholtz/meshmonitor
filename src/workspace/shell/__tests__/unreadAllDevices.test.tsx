/**
 * @vitest-environment jsdom
 *
 * The device switcher's red edge and each device row's count cover everything
 * unread on a device you are not on, muted channels left out: a Meshtastic
 * device's DMs and channel messages (`/unread-by-source?includeChannels=true`,
 * MQTT left out where the viewer hides it), and a MeshCore device's channels,
 * DMs and rooms, counted in the page from its own read markers since the
 * server reports nothing for MeshCore.
 */
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWorkspace, type RenderWorkspaceOptions } from '../../test/renderWorkspace';
import { SOURCE_IDS } from '../../__fixtures__/athens';
import { prefsFixture } from '../../__fixtures__/prefsFixture';
import { meshcoreFixtures } from '../../__fixtures__/meshcore';
import { ToastProvider } from '../../../components/ToastContainer';
import WorkspaceShell from '../WorkspaceShell';

const G2 = `/source/${SOURCE_IDS.g2}`;
const HELTEC = `/source/${SOURCE_IDS.heltec}`;

function renderMenu(route: string, opts: RenderWorkspaceOptions = {}) {
  const store = prefsFixture({ 'workspace.navigation': 'menu' });
  renderWorkspace(
    <ToastProvider>
      <WorkspaceShell>
        <p>page</p>
      </WorkspaceShell>
    </ToastProvider>,
    { route, ...opts, fixtures: { ...store.fixtures, ...opts.fixtures } },
  );
}

const menu = () => screen.findByRole('navigation', { name: 'Main' });
const asked = () => vi.mocked(fetch).mock.calls.map(([u]) => String(u)).filter((u) => u.includes('/api/messages/unread-by-source'));

async function openList() {
  fireEvent.click(within(await menu()).getByRole('button', { name: /switch device/ }));
  return screen.findByRole('dialog', { name: 'Devices' });
}

describe('unread on every device', () => {
  it('counts a Meshtastic device’s channel messages, not only its DMs', async () => {
    renderMenu(`${HELTEC}/nodes`, {
      fixtures: {
        ...meshcoreFixtures({ writes: [] }),
        // What the server sends: nothing for MeshCore, channels for G2.
        'GET /api/messages/unread-by-source': () => ({ sources: { [SOURCE_IDS.g2]: { directMessages: 0, channels: 3 } } }),
      },
    });
    const button = within(await menu()).getByRole('button', { name: /switch device/ });
    await waitFor(() => expect(button).toHaveAttribute('data-unread'));
    expect(asked().some((u) => u.includes('includeChannels=true'))).toBe(true);
    const list = await openList();
    expect(within(list).getByRole('link', { name: /^Station G2.*3 unread/ })).toHaveAttribute('data-unread');
  });

  it('counts a reply once: it is a channel message', async () => {
    renderMenu(`${HELTEC}/nodes`, {
      fixtures: {
        ...meshcoreFixtures({ writes: [] }),
        'GET /api/user/map-preferences': () => ({ preferences: { unreadIncludeReplies: true } }),
        'GET /api/messages/unread-by-source': () => ({ sources: { [SOURCE_IDS.g2]: { directMessages: 1, channels: 3, channelReplies: 2 } } }),
      },
    });
    const list = await openList();
    await within(list).findByRole('link', { name: /^Station G2.*4 unread/ });
  });

  it('counts a MeshCore device the server reports nothing for, from its own read markers', async () => {
    renderMenu(`${G2}/nodes`, {
      fixtures: {
        ...meshcoreFixtures({ writes: [] }),
        'GET /api/messages/unread-by-source': () => ({ sources: {} }),
      },
    });
    const button = within(await menu()).getByRole('button', { name: /switch device/ });
    await waitFor(() => expect(button).toHaveAttribute('data-unread'));
    const list = await openList();
    expect(within(list).getByRole('link', { name: /^Heltec MeshCore.*unread/ })).toHaveAttribute('data-unread');
  });

  it('leaves a MeshCore device with nothing new unmarked', async () => {
    renderMenu(`${G2}/nodes`, {
      fixtures: {
        ...meshcoreFixtures({ writes: [] }),
        'GET /api/messages/unread-by-source': () => ({ sources: {} }),
        'GET /api/sources/:id/meshcore/messages/channel-counts': () => ({ success: true, counts: {}, latestTimestamps: {} }),
        'GET /api/sources/:id/meshcore/messages/room-stats': () => ({ success: true, data: [] }),
        'GET /api/sources/:id/meshcore/messages/dm-peers': () => ({ success: true, data: [] }),
      },
    });
    const list = await openList();
    const row = await within(list).findByRole('link', { name: /^Heltec MeshCore/ });
    // Give the background reads time to land before saying nothing is unread.
    await new Promise((r) => setTimeout(r, 300));
    expect(row).not.toHaveAttribute('data-unread');
    expect(within(await menu()).getByRole('button', { name: /switch device/ })).not.toHaveAttribute('data-unread');
  });
});
