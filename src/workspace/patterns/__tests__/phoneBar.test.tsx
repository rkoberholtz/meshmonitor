/**
 * @vitest-environment jsdom
 *
 * Phone sub-page headers (#6365 U20, consistency pass): every header with a
 * back link is the shared PhoneHeader, so Back names the parent and the page
 * heading sits under the bar at one size. jsdom has no layout, so this checks
 * the structure; the 390 px layout is checked in a browser.
 */
import { describe, it, expect, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import ph from '../PhoneHeader.module.css';
import { phoneHeaderBar } from '../../test/phoneHeader';
import ChangePasswordPage from '../../you/ChangePasswordPage';
import { renderAccount } from '../../you/__tests__/accountHarness';
import { g2, renderSettings } from '../../settings/__tests__/renderSettings';
import { AUTO, renderAutomations } from '../../automations/__tests__/renderAutomations';

vi.mock('../../../contexts/WebSocketContext', async (orig) => (await import('../../meshcore/__tests__/mocks')).wsMock(orig));
vi.mock('../../../App', async () => ({ default: (await import('../../__tests__/pageStub')).pageStub('app') }));

/** The heading is the Large title under the shared bar, whose Back names the parent. */
function expectPhoneBar(title: HTMLElement, backLabel: string) {
  expect(title).toHaveClass(ph.title);
  const header = phoneHeaderBar(title);
  expect(header).toHaveClass(ph.bar);
  const label = within(header).getByText(backLabel);
  expect(label).toHaveClass(ph.parent);
  expect(label.parentElement).toHaveClass(ph.back);
  expect(label.parentElement!.parentElement).toBe(header);
}

describe('phone sub-page headers', () => {
  it('You › Change password', async () => {
    renderAccount(<ChangePasswordPage />, '/you/password', { phone: true });
    expectPhoneBar(await screen.findByRole('heading', { level: 1, name: 'Change Password' }), 'Sign-in & security');
  });

  it('a device settings category (Restart and reset)', async () => {
    renderSettings(`${g2}/settings/maintenance/danger`, { phone: true });
    const back = await screen.findByTestId('settings-back', {}, { timeout: 10_000 });
    expect(back).toHaveClass(ph.back);
    const header = back.parentElement!;
    expect(header).toHaveClass(ph.bar);
    expect(phoneHeaderBar(screen.getByRole('heading', { level: 1 }))).toBe(header);
    expect(screen.getByRole('heading', { level: 1 })).toHaveClass(ph.title);
    expect(await within(back).findByText('Settings')).toHaveClass(ph.parent);
  });

  it('a built-in automation with a long title (Cutoff Airtime Utilization Threshold)', async () => {
    renderAutomations(`${AUTO}/airtime-cutoff`, { phone: true });
    const title = await screen.findByRole('heading', { level: 1, name: 'Cutoff Airtime Utilization Threshold' }, { timeout: 10_000 });
    expectPhoneBar(title, 'Built-ins');
  });
});
