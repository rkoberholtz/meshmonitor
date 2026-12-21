/**
 * @vitest-environment jsdom
 *
 * PhoneHeader, the one phone page header: a 52 px bar with Back (the parent's
 * name) and actions, and the page's 24 px heading under it. When the heading
 * scrolls under the bar the title takes the parent's place there. A parent
 * name that does not fit shows the chevron alone, never a cut-off word.
 * jsdom has no layout or IntersectionObserver; both are stood in for here.
 */
import { afterEach, describe, it, expect, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { PhoneHeader } from '../PhoneHeader';
import styles from '../PhoneHeader.module.css';

type Cb = (e: Array<{ isIntersecting: boolean; boundingClientRect: { top: number } }>) => void;
let fire: Cb | null = null;
class FakeIO {
  constructor(cb: Cb) { fire = cb; }
  observe() {}
  disconnect() {}
}

afterEach(() => {
  vi.unstubAllGlobals();
  fire = null;
});

const renderHeader = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('PhoneHeader', () => {
  it('Large: Back names the parent, the page heading is the h1, actions sit in the bar', () => {
    renderHeader(<PhoneHeader back={{ to: '/server', label: 'Global settings' }} title="Users" subtitle="6 users · 1 inactive" end={<button type="button">Add</button>} />);
    const bar = screen.getByRole('banner');
    expect(within(bar).getByRole('link', { name: 'Global settings' })).toHaveAttribute('href', '/server');
    expect(within(bar).getByRole('button', { name: 'Add' })).toBeInTheDocument();
    const h1 = screen.getByRole('heading', { level: 1, name: 'Users' });
    expect(h1).toHaveClass(styles.title);
    expect(bar).not.toContainElement(h1);
    expect(screen.getByText('6 users · 1 inactive')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(bar).not.toHaveAttribute('data-stuck');
  });

  it('Large, scrolled: the title moves into the bar and Back keeps its name', () => {
    vi.stubGlobal('IntersectionObserver', FakeIO);
    renderHeader(<PhoneHeader back={{ to: '/server', label: 'Global settings' }} title="Users" />);
    const bar = screen.getByRole('banner');
    act(() => fire!([{ isIntersecting: false, boundingClientRect: { top: -40 } }]));
    expect(bar).toHaveAttribute('data-stuck');
    expect(within(bar).getByText('Users')).toHaveClass(styles.barTitle);
    expect(within(bar).getByRole('link', { name: 'Global settings' })).toBeInTheDocument();
    act(() => fire!([{ isIntersecting: true, boundingClientRect: { top: 60 } }]));
    expect(bar).not.toHaveAttribute('data-stuck');
  });

  it('a heading still below the bar (not yet scrolled to) does not count as scrolled away', () => {
    vi.stubGlobal('IntersectionObserver', FakeIO);
    renderHeader(<PhoneHeader back={{ to: '/x', label: 'Overview' }} title="Audit log" />);
    act(() => fire!([{ isIntersecting: false, boundingClientRect: { top: 900 } }]));
    expect(screen.getByRole('banner')).not.toHaveAttribute('data-stuck');
  });

  it('Back can be a button', async () => {
    const onClick = vi.fn();
    renderHeader(<PhoneHeader back={{ onClick, label: 'Users' }} title="nikos" />);
    await userEvent.click(screen.getByRole('button', { name: 'Users' }));
    expect(onClick).toHaveBeenCalled();
  });

  it('a parent name too long for the bar shows the chevron alone, still named', () => {
    const sw = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(300);
    const cw = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(120);
    renderHeader(<PhoneHeader back={{ to: '/x', label: 'A very long parent page name' }} title="Child" />);
    const link = screen.getByRole('link', { name: 'A very long parent page name' });
    expect(link).toHaveAttribute('data-fits', 'false');
    sw.mockRestore();
    cw.mockRestore();
  });

  it('Compact: the h1 and subtitle sit in the bar; Back is the chevron alone, still named', () => {
    renderHeader(<PhoneHeader form="compact" back={{ to: '/overview', label: 'Overview' }} title="# LongFast" subtitle="Primary · 9 nodes heard today" />);
    expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute('data-fits', 'false');
    const bar = screen.getByRole('banner');
    const h1 = within(bar).getByRole('heading', { level: 1, name: '# LongFast' });
    expect(h1).toHaveClass(styles.compactTitle);
    expect(within(bar).getByText('Primary · 9 nodes heard today')).toBeInTheDocument();
  });
});
