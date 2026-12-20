/**
 * @vitest-environment jsdom
 *
 * Board 8-16 (phone): Heltec MeshCore's Home. Advert and Flood advert under
 * the header, Disconnect in the Connection card; the tools, then
 * Channels, Rooms and Direct messages.
 */
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expectBoard } from '../../test/boardChecks';
import { joined } from '../../chat/__tests__/renderChat';
import { HELTEC, renderMeshCore } from './renderMeshCore';

vi.mock('../../../contexts/WebSocketContext', async (orig) => (await import('./mocks')).wsMock(orig));

describe('8-16-meshcore-home', () => {
  it('8-16-meshcore-home shows the board', async () => {
    const { container } = renderMeshCore(HELTEC, { phone: true });
    await screen.findByText('Kifisia BBS');
    await screen.findByText('Glyfada Beach');
    expect(screen.getByRole('button', { name: 'Advert (nearby, zero-hop)' })).toHaveTextContent('Advert');
    // The ⋯ is gone: the adverts are on the page, Disconnect in the Connection card.
    expectBoard('8-16-meshcore-home', joined(container), { staged: ['Advert (nearby, zero-hop)', 'Disconnect', 'Sends'] });
  });

  it('without connection:read the phone keeps the device header and switcher; only the content is the note', async () => {
    renderMeshCore(HELTEC, {
      phone: true,
      permissions: { bySource: { 'src-heltec': { nodes: { read: true, write: false } } } },
    });
    expect(await screen.findByText('You do not have permission to view this MeshCore source.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Heltec MeshCore: switch device' })).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.queryByRole('button', { name: 'Flood advert' })).toBeNull();
  });

  it('Disconnect is in the Connection card, and sends one request', async () => {
    const { log } = renderMeshCore(HELTEC, { phone: true });
    await screen.findByText('Kifisia BBS');
    fireEvent.click(screen.getByRole('button', { name: /^Heltec MeshCore.*Connected/ }));
    const card = await screen.findByRole('dialog', { name: 'Connection' });
    expect(card).toHaveTextContent('Stops talking to the radio; history stays here');
    fireEvent.click(within(card).getByRole('button', { name: 'Disconnect' }));
    await waitFor(() => expect(log.writes.filter((w) => w.path.endsWith('/disconnect'))).toHaveLength(1));
  });
});
