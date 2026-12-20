/**
 * @vitest-environment jsdom
 *
 * Board 13-16 (Task 6.4): on phone, Server is a page under You (s13n7) that
 * lists the categories the user can open, and says what a non-admin sees.
 */
import { describe, it, expect } from 'vitest';
import { screen, within } from '@testing-library/react';
import { expectBoard } from '../../test/boardChecks';
import { grants, renderServer } from './serverHarness';

/** The board's pages that were split by subject or renamed. */
const STAGED = ['Notification services', 'Security & privacy', 'Backup & maintenance', 'Background jobs', 'Integrations'];

describe('13-16-server-list', () => {
  it('13-16-server-list shows the board', async () => {
    const { container } = renderServer('/server', { phone: true });
    await screen.findByText('Notifications');
    expectBoard('13-16-server-list', container, { staged: STAGED });
    expect(screen.getAllByRole('link', { name: /You/ }).some((a) => a.getAttribute('href') === '/you')).toBe(true);
    expect(screen.getByRole('link', { name: /Channel database/ })).toHaveAttribute('href', '/server/channel-database');
  });

  it('a settings viewer gets Privacy & public access (the hosted documents) and Map & tiles (view only); Backup is admins only (#6647)', async () => {
    renderServer('/server', { phone: true, permissions: grants({ read: true }) });
    const row = await screen.findByRole('link', { name: /Privacy & public access/ });
    const region = (name: string) => within(screen.getByRole('region', { name })).getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(row).toBeInTheDocument();
    expect(region('Map & analysis')).toEqual(['/server/map']);
    expect(region('Access & sharing')).toEqual(['/server/privacy']);
    expect(screen.queryByRole('region', { name: 'Basics' })).toBeNull();
  });

  it('the note does not offer Backup to settings users: it is admins only (#6365 U41)', async () => {
    renderServer('/server', { phone: true, permissions: grants({ read: true }) });
    await screen.findByRole('link', { name: /Privacy & public access/ });
    const note = screen.getByText(/^Not an admin:/);
    expect(note.textContent).not.toMatch(/Backup/);
    expect(note.textContent).toMatch(/Privacy & public access/);
  });

  it('a phone category page goes back to the list', async () => {
    renderServer('/server/backup', { phone: true });
    expect(await screen.findByRole('link', { name: /Global Settings/ })).toHaveAttribute('href', '/server');
  });
});
