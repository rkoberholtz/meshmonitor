/**
 * @vitest-environment jsdom
 *
 * A MeshCore contact's direct messages (`dm/<key>`) and the list to start one
 * from (`dms`), in the Workspace's own layout: the Classic page is not mounted.
 */
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { HELTEC, renderMeshCore, requests } from './renderMeshCore';
import { MC } from '../../__fixtures__/meshcoreKeys';

vi.mock('../../../contexts/WebSocketContext', async (orig) => (await import('./mocks')).wsMock(orig));

const DM = `${HELTEC}/dm/${MC.glyfada}`;
const sends = (log: { writes: Array<{ method: string; path: string; body: unknown }> }) => log.writes.filter((w) => w.path.endsWith('/messages/send'));

describe('MeshCore direct messages', () => {
  it('shows the conversation, the unread line and our delivery, and opening it sends nothing', async () => {
    const { log, container } = renderMeshCore(DM);
    expect(await screen.findByText('Great, I will bring the spare antenna.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Glyfada Beach');
    expect(within(screen.getByRole('heading', { level: 1 })).getByRole('link')).toHaveAttribute('href', `${HELTEC}/node/${MC.glyfada}`);
    expect(container.querySelector('[data-unread-divider]')).not.toBeNull();
    expect(screen.getByTitle('Delivery Details')).toHaveTextContent(/Delivered/);
    expect(container.querySelector('.meshcore-page')).toBeNull();
    expect(log.writes).toEqual([]);
  });

  it('Send posts one direct message to that contact and clears the box', async () => {
    const { log } = renderMeshCore(DM);
    await screen.findByText('Great, I will bring the spare antenna.');
    const box = await screen.findByRole('combobox');
    fireEvent.change(box, { target: { value: 'See you there' } });
    fireEvent.click(screen.getByRole('button', { name: /^Send/ }));
    await waitFor(() => expect(sends(log)).toHaveLength(1));
    expect(sends(log)[0].body).toMatchObject({ text: 'See you there', toPublicKey: MC.glyfada });
    await waitFor(() => expect(box).toHaveValue(''));
  });

  it('says when the contact is not in the radio\'s list, which the radio cannot message, and only then', async () => {
    const { log } = renderMeshCore(DM);
    expect(await screen.findByText("Not in the radio's contact list")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add to radio/ })).toBeInTheDocument();
    expect(log.writes).toEqual([]);
  });

  it('has no such notice for a contact the radio holds', async () => {
    renderMeshCore(`${HELTEC}/dm/${MC.nikos}`);
    expect(await screen.findByRole('heading', { level: 1, name: /Nikos T-Echo/ })).toBeInTheDocument();
    expect(await screen.findByText('No messages with this contact yet')).toBeInTheDocument();
    expect(screen.queryByText("Not in the radio's contact list")).toBeNull();
  });

  it('a key prefix in the address opens the contact it names', async () => {
    renderMeshCore(`${HELTEC}/dm/${MC.glyfada.slice(0, 12)}`);
    expect(await screen.findByText('Great, I will bring the spare antenna.')).toBeInTheDocument();
    expect(requests('GET', `/api/sources/src-heltec/meshcore/messages/dm/${MC.glyfada}`)).toBeGreaterThan(0);
  });

  it('a repeater opens its node page: it cannot receive direct messages', async () => {
    renderMeshCore(`${HELTEC}/dm/${MC.lycabettus}`);
    expect(await screen.findByRole('heading', { level: 1, name: /Lycabettus Repeater/ })).toBeInTheDocument();
    expect(requests('GET', /messages\/dm\//)).toBe(0);
  });

  it('Clear messages asks first, then clears that conversation once', async () => {
    const { log } = renderMeshCore(DM);
    await screen.findByText('Great, I will bring the spare antenna.');
    fireEvent.click(screen.getByRole('button', { name: 'Clear messages' }));
    const sheet = await screen.findByRole('dialog', { name: 'Clear messages' });
    expect(log.writes).toEqual([]);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Clear messages' }));
    await waitFor(() => expect(log.writes.filter((w) => w.method === 'DELETE')).toHaveLength(1));
    expect(log.writes[0].path).toContain(`/messages/conversation/${MC.glyfada}`);
  });

  it('the list leaves out repeaters and rooms, and search finds a contact by name', async () => {
    renderMeshCore(`${HELTEC}/dms`);
    const list = await screen.findByRole('list', { name: 'Direct messages' });
    expect(await within(list).findByRole('link', { name: /Glyfada Beach/ })).toHaveAttribute('href', DM);
    expect(within(list).queryByRole('link', { name: /Lycabettus Repeater/ })).toBeNull();
    expect(within(list).queryByRole('link', { name: /Athens Room/ })).toBeNull();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'nikos' } });
    await waitFor(() => expect(within(list).getAllByRole('link')).toHaveLength(1));
    expect(within(list).getByRole('link', { name: /Nikos T-Echo/ })).toBeInTheDocument();
  });
});
