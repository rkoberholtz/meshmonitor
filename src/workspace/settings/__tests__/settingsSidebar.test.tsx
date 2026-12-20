/**
 * @vitest-environment jsdom
 *
 * The settings list as the sidebar (desktop) and the way back to it (phone):
 * pages under what they are about, with no index page between the list and a
 * page, except Modules'.
 */
import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { g2, renderSettings } from './renderSettings';

vi.mock('../../../contexts/WebSocketContext', async (orig) => ({
  ...(await orig<object>()),
  WebSocketProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('../../../App', async () => ({ default: (await import('../../__tests__/pageStub')).pageStub('app') }));

describe('the settings sidebar', () => {
  it('has Back to the device, and marks the open page once', async () => {
    renderSettings(`${g2}/settings/device/position`);
    const side = await screen.findByRole('complementary', { name: 'Station G2' });
    const back = within(side).getByTestId('settings-back');
    expect(back).toHaveAttribute('href', g2);
    expect(back).toHaveTextContent('Station G2');
    expect(back).toHaveTextContent('Settings');
    expect(await within(side).findByRole('link', { name: 'Position' })).toHaveAttribute('aria-current', 'page');
    expect(within(side).getAllByRole('link', { current: 'page' })).toHaveLength(1);
  });

  it('a page goes back to the list on a phone; a module goes back to All modules', async () => {
    const first = renderSettings(`${g2}/settings/device/position`, { phone: true });
    expect(await screen.findByTestId('settings-back', {}, { timeout: 5000 })).toHaveAttribute('href', `${g2}/settings`);
    first.unmount();
    renderSettings(`${g2}/settings/modules/mqtt`, { phone: true });
    expect(await screen.findByTestId('settings-back', {}, { timeout: 5000 })).toHaveAttribute('href', `${g2}/settings/modules`);
  });
});
