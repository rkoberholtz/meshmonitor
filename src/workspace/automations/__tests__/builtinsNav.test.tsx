/**
 * @vitest-environment jsdom
 *
 * Desktop: every built-in is listed beside the open one, grouped, with its
 * saved state, so moving between them needs no trip back to the list. The
 * phone keeps the page alone. Listing and moving send nothing; leaving unsaved
 * edits asks first. Each Auto Acknowledge template previews its message.
 */
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { AUTO, nonGet, renderAutomations, settle } from './renderAutomations';

vi.mock('../../../contexts/WebSocketContext', async (orig) => (await import('../../meshcore/__tests__/mocks')).wsMock(orig));
vi.mock('../../../App', async () => ({ default: (await import('../../__tests__/pageStub')).pageStub('app') }));

const PAGE = `${AUTO}/auto-acknowledge`;
const nav = () => screen.findByRole('navigation', { name: 'Built-ins' });
const ready = () => screen.findByLabelText('Trigger Pattern (regular expression)');

describe('the list of built-ins beside an open one', () => {
  it('lists all eighteen with their state and marks the open one', async () => {
    renderAutomations(PAGE);
    await ready();
    const list = await nav();
    expect(within(list).getAllByRole('link')).toHaveLength(18);
    expect(within(list).getByRole('link', { name: /^Auto Acknowledge/ })).toHaveAttribute('aria-current', 'page');
    await waitFor(() => expect(within(list).getByRole('link', { name: /^Auto Acknowledge/ })).toHaveTextContent(/On$/));
    expect(within(list).getByRole('link', { name: /^Auto Traceroute/ })).toHaveTextContent(/Off$/);
    expect(within(list).getByRole('link', { name: /^Cutoff Airtime/ })).toHaveTextContent(/30 %$/);
    expect(within(within(list).getByRole('list', { name: 'Replies' })).getAllByRole('link')).toHaveLength(6);
  });

  it('opens another one without sending anything', async () => {
    renderAutomations(PAGE);
    await ready();
    const list = await nav();
    fireEvent.click(within(list).getByRole('link', { name: /^Auto Welcome/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Auto Welcome' })).toBeInTheDocument();
    await settle();
    expect(nonGet()).toHaveLength(0);
  });

  it('asks before leaving unsaved edits', async () => {
    renderAutomations(PAGE);
    fireEvent.change(await ready(), { target: { value: 'hello' } });
    await screen.findByText('1 change in Auto Acknowledge');
    fireEvent.click(within(await nav()).getByRole('link', { name: /^Auto Welcome/ }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1, name: 'Auto Welcome' })).toBeNull();
  });

  it('the phone has no such list', async () => {
    renderAutomations(PAGE, { phone: true });
    await ready();
    expect(screen.queryByRole('navigation', { name: 'Built-ins' })).toBeNull();
  });
});

describe('Auto Acknowledge templates', () => {
  it('previews a template under it as it is typed', async () => {
    renderAutomations(PAGE);
    await ready();
    const field = screen.getByLabelText(/Multi-hop/i, { selector: 'textarea' });
    fireEvent.change(field, { target: { value: 'Heard {NUMBER_HOPS} hops' } });
    expect(await screen.findByText(/^Heard \d+ hops$/, { ignore: 'textarea' })).toBeInTheDocument();
  });

  it('opens the token reference from its page', async () => {
    renderAutomations(PAGE);
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Tokens' }));
    expect(await screen.findByRole('dialog', { name: 'Available message tokens' })).toHaveTextContent('{LONG_NAME}');
  });
});
