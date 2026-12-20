/**
 * @vitest-environment jsdom
 *
 * The open Global Settings page's sections, under it in the list beside it.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderServer } from './serverHarness';

const list = () => screen.findByRole('complementary', { name: 'Global Settings' });
const SECTIONS = /^Sections of Map & tiles$/;
const titles = (el: HTMLElement) => within(el).getAllByRole('button').map((b) => b.textContent);

describe('the sections of the open page', () => {
  const scroll = vi.fn();
  beforeEach(() => {
    scroll.mockReset();
    Element.prototype.scrollIntoView = scroll;
  });

  it('are listed under it in page order, and jump to their section', async () => {
    const { container } = renderServer('/server/map');
    const sections = await within(await list()).findByRole('list', { name: SECTIONS });
    const onPage = () => [...container.querySelectorAll('section[role="group"] > h2')].map((h) => h.textContent);
    await waitFor(() => expect(titles(sections).length).toBeGreaterThan(2));
    expect(titles(sections)).toEqual(onPage());
    const last = within(sections).getAllByRole('button').at(-1)!;
    fireEvent.click(last);
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll.mock.contexts[0]).toBe(screen.getByRole('group', { name: last.textContent! }));
    expect(screen.getByRole('group', { name: last.textContent! })).toHaveFocus();
  });

  it('fold away and come back', async () => {
    renderServer('/server/map');
    const fold = await within(await list()).findByRole('button', { name: SECTIONS });
    expect(fold).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(fold);
    expect(fold).toHaveAttribute('aria-expanded', 'false');
    expect(within(await list()).queryByRole('list', { name: SECTIONS })).toBeNull();
    fireEvent.click(fold);
    expect(within(await list()).getByRole('list', { name: SECTIONS })).toBeInTheDocument();
  });

  it('change with the page, and a page with one section lists none', async () => {
    renderServer('/server/map');
    await within(await list()).findByRole('button', { name: SECTIONS });
    fireEvent.click(within(await list()).getByRole('link', { name: 'Privacy & public access' }));
    await within(await list()).findByRole('button', { name: 'Sections of Privacy & public access' });
    expect(within(await list()).queryByRole('button', { name: SECTIONS })).toBeNull();
    fireEvent.click(within(await list()).getByRole('link', { name: 'Analytics' }));
    await screen.findByRole('group', { name: 'Visitor analytics' });
    expect(within(await list()).queryByRole('button', { name: /^Sections of/ })).toBeNull();
  });
});
