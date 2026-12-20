/**
 * @vitest-environment jsdom
 *
 * The phone Overview Home: `/overview` below 768 px, under the shell's
 * "Overview ▾" header: the all-devices pages as a list, then the devices as
 * the switcher lists them. The install-wide tools are in Global Settings.
 */
import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWorkspace, type RenderWorkspaceOptions } from '../../test/renderWorkspace';
import { expectBoard } from '../../test/boardChecks';
import { SOURCE_IDS } from '../../__fixtures__/athens';
import WorkspaceApp from '../../WorkspaceApp';

vi.mock('../../../contexts/WebSocketContext', async (orig) => ({
  ...(await orig<object>()),
  WebSocketProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

const renderHome = (opts: RenderWorkspaceOptions = {}) => renderWorkspace(<WorkspaceApp />, { route: '/overview', phone: true, ...opts });
const rows = (name: string) =>
  within(screen.getByRole('navigation', { name })).getAllByRole('link').map((a) => [a.querySelector('[data-row-title]')?.textContent, a.getAttribute('href')]);

describe('5-07-overview-home', () => {
  it('lists the all-devices pages, then the devices as the switcher does, with no note', async () => {
    const { container } = renderHome();
    await screen.findByText('118 nodes');
    await screen.findByText('Station G2');
    expectBoard('5-07-overview-home', container);
    expect(rows('Monitor')).toEqual([
      ['Map', '/overview/map'],
      ['Dashboard', '/overview/dashboard'],
      ['Messages', '/overview/messages'],
      ['Telemetry', '/overview/telemetry'],
      ['Packets', '/overview/packets'],
      ['Map Analysis', '/overview/analysis'],
      ['Analysis & Reports', '/overview/reports'],
    ]);
    const devices = within(screen.getByRole('navigation', { name: 'Devices' }));
    expect(await devices.findByRole('link', { name: /^Heltec MeshCore, MeshCore · Connected, 2 unread/ })).toHaveTextContent('HM');
    expect(devices.getByRole('link', { name: 'Add device' })).toBeInTheDocument();
    expect(screen.queryByText(/first row of the device switcher/)).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'This MeshMonitor' })).toBeNull();
  });

  it('a device opens the device', async () => {
    renderHome();
    const g2 = await within(await screen.findByRole('navigation', { name: 'Devices' })).findByRole('link', { name: /^Station G2/ });
    expect(g2).toHaveAttribute('href', `/source/${SOURCE_IDS.g2}`);
  });

  it('the header names the Overview and opens the switcher; Home is the current tab', async () => {
    renderHome();
    expect(await screen.findByRole('button', { name: 'Overview: switch device' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Home/ })).toHaveAttribute('aria-current', 'page');
  });

  it('a non-admin sees only the devices they can read, and no Add device', async () => {
    renderHome({ permissions: { global: {}, bySource: { [SOURCE_IDS.g2]: { messages: { read: true, write: false } } } } });
    const devices = within(await screen.findByRole('navigation', { name: 'Devices' }));
    await devices.findByRole('link', { name: /^Station G2/ });
    expect(devices.queryByRole('link', { name: /^Rooftop RAK/ })).toBeNull();
    expect(devices.queryByRole('link', { name: 'Add device' })).toBeNull();
  });
});
