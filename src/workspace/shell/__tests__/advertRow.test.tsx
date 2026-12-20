/**
 * @vitest-environment jsdom
 *
 * Advert and Flood advert under a MeshCore device's name: the same two buttons
 * on every page of it, one request per press, and no copies on the pages.
 */
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { prefsFixture } from '../../__fixtures__/prefsFixture';
import { SOURCE_IDS } from '../../__fixtures__/athens';
import { HELTEC, renderMeshCore } from '../../meshcore/__tests__/renderMeshCore';

vi.mock('../../../contexts/WebSocketContext', async (orig) => (await import('../../meshcore/__tests__/mocks')).wsMock(orig));

type Opts = NonNullable<Parameters<typeof renderMeshCore>[1]>;
const inMenu = (route: string, opts: Opts = {}) =>
  renderMeshCore(route, { ...opts, fixtures: { ...prefsFixture({ 'workspace.navigation': 'menu' }).fixtures, ...opts.fixtures } });
const menu = () => screen.findByRole('navigation', { name: 'Main' });
const NEARBY = 'Advert (nearby, zero-hop)';
const adverts = (log: { writes: Array<{ path: string; body?: unknown }> }) => log.writes.filter((w) => w.path.endsWith('/meshcore/advert'));

describe('AdvertRow', () => {
  it.each(['channel/1', 'nodes', 'telemetry', 'info', 'map', 'dms', 'settings/contacts'])('is in the main menu on %s, and only there', async (page) => {
    inMenu(`${HELTEC}/${page}`);
    const nav = await menu();
    expect(await within(nav).findByRole('button', { name: NEARBY })).toBeEnabled();
    expect(within(nav).getByRole('button', { name: 'Flood advert' })).toBeEnabled();
    await new Promise((r) => setTimeout(r, 400));
    expect(screen.getAllByRole('button', { name: /^(Send advert|Flood advert|Advert \(nearby, zero-hop\))$/ })).toHaveLength(2);
  }, 30_000);

  it('is on the settings pages with the icon rail too, once', async () => {
    renderMeshCore(`${HELTEC}/settings/contacts`, { fixtures: prefsFixture({ 'workspace.navigation': 'icons' }).fixtures });
    expect(await screen.findByRole('button', { name: NEARBY }, { timeout: 8000 })).toBeEnabled();
    expect(screen.getAllByRole('button', { name: 'Flood advert' })).toHaveLength(1);
  }, 30_000);

  it('a Meshtastic device has none', async () => {
    inMenu(`/source/${SOURCE_IDS.g2}/nodes`);
    await within(await menu()).findByRole('link', { name: 'Nodes' });
    expect(screen.queryByRole('button', { name: NEARBY })).toBeNull();
  });

  it('a second press while one is on its way sends nothing, and the result is said', async () => {
    let finish!: () => void;
    const gate = new Promise<void>((r) => (finish = r));
    let posts = 0;
    inMenu(`${HELTEC}/nodes`, {
      fixtures: {
        'POST /api/sources/:id/meshcore/advert': async () => {
          posts++;
          await gate;
          return { success: true, data: { mode: 'zero_hop' } };
        },
      } as Opts['fixtures'],
    });
    const button = await within(await menu()).findByRole('button', { name: NEARBY });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(button).toBeDisabled());
    expect(posts).toBe(1);
    finish();
    expect(await screen.findByText('Advert sent from Heltec MeshCore')).toBeInTheDocument();
    expect(posts).toBe(1);
    await waitFor(() => expect(button).toBeEnabled());
  });

  it('a failed advert says so, is not sent again, and frees the buttons', async () => {
    let posts = 0;
    inMenu(`${HELTEC}/nodes`, {
      fixtures: {
        'POST /api/sources/:id/meshcore/advert': () => {
          posts++;
          return new Response(JSON.stringify({ success: false, error: 'Failed to send advert', code: 'ADVERT_FAILED' }), { status: 400 });
        },
      } as Opts['fixtures'],
    });
    const button = await within(await menu()).findByRole('button', { name: NEARBY });
    fireEvent.click(button);
    expect(await screen.findByText('Failed to send advert')).toBeInTheDocument();
    await waitFor(() => expect(button).toBeEnabled());
    expect(posts).toBe(1);
  });

  it('receive-only turns both off and says why', async () => {
    inMenu(`${HELTEC}/nodes`, { fixtures: { 'GET /api/device/tx-status': () => ({ txEnabled: false, canTransmit: false }) } as Opts['fixtures'] });
    const nav = await menu();
    await waitFor(() => expect(within(nav).getByRole('button', { name: NEARBY })).toBeDisabled());
    expect(within(nav).getByRole('button', { name: 'Flood advert' })).toBeDisabled();
    expect(within(nav).getByRole('button', { name: NEARBY })).toHaveAttribute('title', expect.stringMatching(/Receive-only/));
  });

  it('the slim menu opens both from one button, and Flood still asks', async () => {
    const { log } = inMenu(`${HELTEC}/nodes`, { width: 820 });
    fireEvent.click(await within(await menu()).findByRole('button', { name: 'Advert' }));
    const both = await screen.findByRole('menu', { name: 'Advert' });
    fireEvent.click(within(both).getByRole('menuitem', { name: /^Flood advert/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Send a flood advert?' });
    expect(adverts(log)).toHaveLength(0);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Send flood advert' }));
    await waitFor(() => expect(adverts(log).map((w) => w.body)).toEqual([{ mode: 'flood' }]));
  });
});
