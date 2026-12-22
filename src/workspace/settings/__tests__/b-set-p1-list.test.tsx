/**
 * @vitest-environment jsdom
 *
 * Board b-set-p1-list (phone): a device's settings list is a page, with Back
 * to Home, PINNED, ON THE RADIO (Identity, LoRa, Channels, Security, Device ›,
 * Modules ›, Maintenance ›) and IN MESHMONITOR, and with a radio edit queued
 * the one-line save bar with Review (Task 5.3). The search field is Task 5.4's (pins.test.tsx).
 */
import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expectBoard } from '../../test/boardChecks';
import { SOURCE_IDS } from '../../__fixtures__/athens';
import { g2, goTo, mqtt, renderSettings } from './renderSettings';

vi.mock('../../../contexts/WebSocketContext', async (orig) => ({
  ...(await orig<object>()),
  WebSocketProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('../../../App', async () => ({ default: (await import('../../__tests__/pageStub')).pageStub('app') }));

const pins = { 'GET /api/user/preferences': () => ({ success: true, data: { preferences: { 'settings.pins': ['modules/mqtt', 'modules/storeforward'] } } }) };
const list = () => screen.findByRole('navigation', { name: 'Settings' }, { timeout: 5000 });

describe('b-set-p1-list', () => {
  it('b-set-p1-list shows the board', async () => {
    const { container } = renderSettings(`${g2}/settings/lora`, { phone: true, fixtures: pins });
    const hops = await screen.findByLabelText('Hop Limit', {}, { timeout: 5000 });
    await waitFor(() => expect(hops).toHaveValue(3));
    fireEvent.change(hops, { target: { value: '4' } });
    goTo(`${g2}/settings`);
    await within(await list()).findAllByText('Store & Forward');
    expect(screen.getByRole('region', { name: 'Unsaved radio changes' })).toHaveTextContent('1 unsaved change');
    expectBoard('b-set-p1-list', container);
    const pinned = within(await list()).getByRole('list', { name: 'Pinned' });
    expect(within(pinned).getByRole('link', { name: 'MQTT' })).toHaveAttribute('href', `${g2}/settings/modules/mqtt`);
    expect(screen.queryByTestId('page-app')).toBeNull();
  });

  it('lists the pages under what they are about, each once', async () => {
    renderSettings(`${g2}/settings`, { phone: true });
    const nav = await list();
    await within(nav).findByRole('link', { name: /^Neighbor Info/ }, { timeout: 5000 });
    const groups = within(nav).getAllByRole('list').map((l) => [
      within(nav).getByRole('heading', { name: new RegExp(`^${l.getAttribute('aria-label') ?? document.getElementById(l.getAttribute('aria-labelledby')!)!.textContent}$`) }).textContent,
      within(l).getAllByRole('link').map((a) => a.getAttribute('href')!.replace(`${g2}/settings/`, '')),
    ]);
    const modules = groups.find(([name]) => name === 'Modules')![1] as string[];
    expect(modules[0]).toBe('modules');
    expect(modules.slice(1).every((p) => p.startsWith('modules/'))).toBe(true);
    expect(groups.filter(([name]) => name !== 'Modules')).toEqual([
      ['Radio', ['identity', 'lora', 'channels', 'device/device', 'device/position']],
      ['Hardware', ['device/hardware', 'device/power', 'device/display', 'device/network']],
      ['Security and privacy', ['security', 'pki-dm', 'anonymous-viewers']],
      ['Display and alerts', ['node-display', 'telemetry', 'notifications', 'packet-monitor']],
      ['Maintenance', ['maintenance/backup', 'data', 'maintenance/danger']],
    ]);
  });

  it('the phone list page is the page\'s main landmark', async () => {
    renderSettings(`${g2}/settings`, { phone: true });
    const nav = await list();
    expect(within(screen.getByRole('main')).getByRole('navigation', { name: 'Settings' })).toBe(nav);
  });

  it('Back leads to the device Home', async () => {
    renderSettings(`${g2}/settings`, { phone: true });
    await list();
    expect(screen.getByTestId('settings-back')).toHaveAttribute('href', g2);
  });

  it('PINNED shows only with pins', async () => {
    renderSettings(`${g2}/settings`, { phone: true });
    const nav = await list();
    await within(nav).findByRole('link', { name: /Node identity/ });
    expect(within(nav).queryByRole('list', { name: 'Pinned' })).toBeNull();
  });

  it('a viewer without write access sees View only', async () => {
    renderSettings(`${g2}/settings`, {
      phone: true,
      // messages read: Notifications (the viewer's own) need it on this source.
      permissions: { bySource: { [SOURCE_IDS.g2]: { configuration: { read: true, write: false }, settings: { read: true, write: false }, messages: { read: true, write: false } } } },
    });
    const nav = await list();
    await within(nav).findByRole('link', { name: /Node identity/ });
    // All of Radio: one badge on the group.
    const radioTitle = within(nav).getByText('Radio').closest('h2')!;
    expect(within(radioTitle).getByText('View only')).toBeInTheDocument();
    // Display and alerts is mixed (Notifications is the viewer's own): a badge on each row they may only look at.
    const display = within(nav).getByRole('list', { name: 'Display and alerts' });
    expect(within(within(nav).getByText('Display and alerts').closest('h2')!).queryByText('View only')).toBeNull();
    expect(within(display).getByRole('link', { name: /^Node list and map/ })).toHaveTextContent('View only');
    expect(within(display).getByRole('link', { name: /^Notifications/ })).not.toHaveTextContent('View only');
  });

  it('a broker lists no radio page, and its own under MQTT', async () => {
    renderSettings(`${mqtt}/settings`, { phone: true });
    const nav = await list();
    await within(nav).findByRole('link', { name: 'Node list and map' });
    for (const name of ['Radio', 'Hardware', 'Modules']) expect(within(nav).queryByRole('list', { name })).toBeNull();
    expect(within(within(nav).getByRole('list', { name: 'MQTT' })).getByRole('link', { name: 'Coverage recording' })).toBeInTheDocument();
  });
});
