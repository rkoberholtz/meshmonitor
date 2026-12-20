/**
 * @vitest-environment jsdom
 *
 * Settings search over Global Settings (Task 6.4, s13n0): SERVER_FIELDS
 * lists exactly the rows these pages draw, and a hit opens the page at its row.
 */
import { describe, it, expect } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { SERVER_FIELDS } from '../serverFields';
import { renderServer } from './serverHarness';

const rowIds = () => Array.from(document.querySelectorAll('[data-setting-id]'), (el) => el.getAttribute('data-setting-id')).sort();

describe('Global Settings rows in settings search', () => {
  it.each([
    ['general', 'Default Landing Page'],
    ['devices', 'Default Meshtastic source'],
    ['meshtastic', 'Admin command attempts'],
    ['meshcore', 'MeshWars API key'],
    ['reticulum', 'Destination retention cap'],
    ['storage', 'Message Retention'],
    ['atak', 'Feed port'],
  ])('SERVER_FIELDS lists every setting row of /server/%s', async (page, last) => {
    renderServer(`/server/${page}`);
    await screen.findByLabelText(last);
    await waitFor(() => expect(rowIds()).toEqual(SERVER_FIELDS.filter((f) => f.page === page).map((f) => f.id).sort()));
  });

  it('finds a moved row by name, on its new page', async () => {
    renderServer('/server/general');
    await screen.findByRole('heading', { level: 1, name: 'General' });
    fireEvent.keyDown(document, { key: ',', metaKey: true });
    const d = within(await screen.findByRole('dialog', { name: 'Search settings' }, { timeout: 4000 }));
    fireEvent.change(d.getByRole('combobox', { name: 'Search settings' }), { target: { value: 'message retention' } });
    const hit = d.getByRole('option', { name: /Message Retention/ });
    expect(hit).toHaveAttribute('href', '/server/storage#setting-backup.messageRetentionDays');
    expect(hit).toHaveTextContent('Storage & cleanup');
  });

  it('finds the default landing page and opens General at that row', async () => {
    renderServer('/server/backup');
    await screen.findByRole('heading', { name: 'Backups' });
    fireEvent.keyDown(document, { key: ',', metaKey: true });
    const d = within(await screen.findByRole('dialog', { name: 'Search settings' }, { timeout: 4000 }));
    fireEvent.change(d.getByRole('combobox', { name: 'Search settings' }), { target: { value: 'landing page' } });
    const hit = d.getByRole('option', { name: /Default Landing Page/ });
    expect(hit).toHaveAttribute('href', '/server/general#setting-general.defaultLandingPage');
    fireEvent.click(hit);
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/server/general#setting-general.defaultLandingPage'));
    // General loads lazily and waits for the settings read; a loaded CI runner (Node 25) has taken over 4 s.
    await waitFor(() => expect(document.querySelector('[data-setting-id="general.defaultLandingPage"]')).toHaveAttribute('data-pulse', 'true'), { timeout: 10000 });
  }, 20000);

  it('a section hit for a page that moved lands on its Workspace page', async () => {
    renderServer('/server/backup');
    await screen.findByRole('heading', { name: 'Backups' });
    fireEvent.keyDown(document, { key: ',', metaKey: true });
    const d = within(await screen.findByRole('dialog', { name: 'Search settings' }, { timeout: 4000 }));
    fireEvent.change(d.getByRole('combobox', { name: 'Search settings' }), { target: { value: 'apprise' } });
    expect(d.getByRole('option', { name: /Apprise API Server/ })).toHaveAttribute('href', '/server/notification-services');
  });
});
