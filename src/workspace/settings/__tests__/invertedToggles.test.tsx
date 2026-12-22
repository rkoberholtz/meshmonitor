/**
 * @vitest-environment jsdom
 *
 * Settings the firmware stores as "…disabled" read positively in Workspace:
 * on means the feature works. The page shows the opposite of the stored flag;
 * what is sent to the radio, Review and "was …" all follow the same flip.
 */
import type { ReactNode } from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { TFunction } from 'i18next';
import { formatValue, fieldLabel } from '../radioSections';
import { g2, renderSettings } from './renderSettings';

vi.mock('../../../contexts/WebSocketContext', async (orig) => ({
  ...(await orig<object>()),
  WebSocketProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('../../../App', async () => ({ default: (await import('../../__tests__/pageStub')).pageStub('app') }));

afterEach(() => vi.restoreAllMocks());

const sent: Record<string, unknown>[] = [];
const fixtures = {
  'POST /api/config/device': (_u: URL, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
    return { success: true };
  },
};
const bar = () => screen.findByRole('region', { name: 'Unsaved radio changes' });

describe('positively worded switches for "disabled" firmware flags', () => {
  it('LED heartbeat and Triple-click GPS toggle are on while the firmware flags are off', async () => {
    renderSettings(`${g2}/settings/device/hardware`, { fixtures });
    const led = await screen.findByRole('switch', { name: 'LED heartbeat' }, { timeout: 5000 });
    expect(led).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Triple-click GPS toggle' })).toBeChecked();
    expect(screen.queryByText('LED Heartbeat Disabled')).toBeNull();
    expect(screen.queryByText('Disable Triple Click')).toBeNull();
  });

  it('turning LED heartbeat off sends ledHeartbeatDisabled: true, and Review says Off', async () => {
    sent.length = 0;
    renderSettings(`${g2}/settings/device/hardware`, { fixtures });
    const led = await screen.findByRole('switch', { name: 'LED heartbeat' }, { timeout: 5000 });
    fireEvent.click(led);
    expect(led).not.toBeChecked();
    fireEvent.click(within(await bar()).getByRole('button', { name: 'Review' }));
    const sheet = await screen.findByRole('dialog', { name: 'Review changes' });
    expect(within(sheet).getByText('LED heartbeat').closest('li')).toHaveTextContent('LED heartbeatOnOff');
    fireEvent.click(within(sheet).getByRole('button', { name: /^Save/ }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ ledHeartbeatDisabled: true });
  });

  it('formats and labels the flipped fields for Review and "was …"', () => {
    const t = ((k: string) => ({ 'workspace.settings.tag_on': 'On', 'workspace.settings.tag_off': 'Off' })[k] ?? k) as unknown as TFunction;
    expect(formatValue(t, 'ledHeartbeatDisabled', true)).toBe('Off');
    expect(formatValue(t, 'disableTripleClick', false)).toBe('On');
    expect(formatValue(t, 'paFanDisabled', true)).toBe('Off');
    expect(formatValue(t, 'doubleTapAsButtonPress', true)).toBe('On');
    expect(fieldLabel(t, 'device', 'ledHeartbeatDisabled')).toBe('workspace.settings.device.led_heartbeat');
    expect(fieldLabel(t, 'lora', 'paFanDisabled')).toBe('workspace.settings.lora.pa_fan');
  });
});
