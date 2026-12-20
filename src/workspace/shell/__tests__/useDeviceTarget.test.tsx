/**
 * @vitest-environment jsdom
 *
 * Keeping your place: from an all-devices page, a device row opens the same
 * page on that device where it has one, and the device otherwise.
 */
import { describe, it, expect } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWorkspace } from '../../test/renderWorkspace';
import { SOURCE_IDS } from '../../__fixtures__/athens';
import { prefsFixture } from '../../__fixtures__/prefsFixture';
import { ToastProvider } from '../../../components/ToastContainer';
import WorkspaceShell from '../WorkspaceShell';
import { overviewDeviceKey } from '../useDeviceTarget';

describe('overviewDeviceKey', () => {
  it.each([
    ['/', 'map'],
    ['/overview', 'map'],
    ['/overview/map/', 'map'],
    ['/overview/messages', 'channels'],
    ['/unified/messages', 'channels'],
    ['/overview/telemetry', 'dashboard'],
    ['/overview/dashboard', 'dashboard'],
    ['/overview/packets', null],
    ['/overview/reports/solar', null],
    ['/source/a/map', null],
    ['/overview/mapx', null],
  ])('%s -> %s', (path, key) => expect(overviewDeviceKey(path)).toBe(key));

  it('on a phone /overview is the Overview Home, not the map', () => {
    expect(overviewDeviceKey('/overview', true)).toBeNull();
    expect(overviewDeviceKey('/', true)).toBeNull();
    expect(overviewDeviceKey('/overview/map', true)).toBe('map');
  });
});

describe('device rows from the Overview', () => {
  const render = (route: string) => {
    const store = prefsFixture({ 'workspace.navigation': 'menu' });
    renderWorkspace(
      <ToastProvider>
        <WorkspaceShell>
          <p>page</p>
        </WorkspaceShell>
      </ToastProvider>,
      { route, fixtures: store.fixtures },
    );
  };
  const devices = async () => within(within(await screen.findByRole('navigation', { name: 'Main' })).getByRole('list', { name: 'Devices' }));

  it.each([
    ['/overview/messages', `/source/${SOURCE_IDS.g2}/channels`],
    ['/overview/telemetry', `/source/${SOURCE_IDS.g2}/dashboard`],
    ['/overview/packets', `/source/${SOURCE_IDS.g2}`],
  ])('%s leads to %s', async (route, href) => {
    render(route);
    const g2 = await (await devices()).findByRole('link', { name: /^Station G2/ });
    await waitFor(() => expect(g2).toHaveAttribute('href', href));
  });

  it('the switcher opened on the Overview keeps the place too', async () => {
    render('/overview/map');
    fireEvent.click(within(await screen.findByRole('navigation', { name: 'Main' })).getByRole('button', { name: /switch device/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Devices' });
    const g2 = within(sheet).getByRole('link', { name: /^Station G2/ });
    await waitFor(() => expect(g2).toHaveAttribute('href', `/source/${SOURCE_IDS.g2}/map`));
  });
});
