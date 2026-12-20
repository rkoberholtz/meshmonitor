/**
 * @vitest-environment jsdom
 *
 * The Layers groups fold, say how much of them is on, and remember which are open.
 */
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { renderWorkspace } from '../../test/renderWorkspace';
import LayerGroup, { OPEN_KEY, type LayerGroupSpec, type LayerItem } from '../LayerGroup';

const toggle = (id: string, checked: boolean): LayerItem => ({ kind: 'toggle', id, label: id, checked, onChange: vi.fn() });
const group = (id: string, extra: Partial<LayerGroupSpec> = {}): LayerGroupSpec => ({ id, title: id, items: [toggle(`${id}-a`, true), toggle(`${id}-b`, false)], ...extra });
const show = (...groups: LayerGroupSpec[]) => renderWorkspace(<>{groups.map((g) => <LayerGroup key={g.id} group={g} />)}</>);
const header = (id: string) => screen.getByRole('button', { name: new RegExp(`^${id}`) });

describe('LayerGroup', () => {
  beforeEach(() => localStorage.clear());

  it('starts with the links open and the rest folded', () => {
    show(group('links'), group('overlays'));
    expect(header('links')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('switch', { name: 'links-a' })).toBeInTheDocument();
    expect(header('overlays')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('switch', { name: 'overlays-a' })).toBeNull();
  });

  it('counts what is on, rows behind "N more" and composite controls included', () => {
    const custom = (id: string, on?: boolean): LayerItem => ({ kind: 'custom', id, label: id, node: id, on });
    show(group('overlays', { items: [toggle('a', true), custom('ducting', true), custom('slider')], more: [toggle('b', false)] }));
    expect(header('overlays')).toHaveTextContent('2 of 3 on');
  });

  it('says Off when nothing is on, the given summary when there is one, and nothing when there is nothing to count', () => {
    show(
      group('overlays', { items: [toggle('a', false)] }),
      group('base', { summary: 'OpenStreetMap' }),
      group('filters', { items: [{ kind: 'custom', id: 'age', label: 'age', node: 'age' }] }),
    );
    expect(header('overlays')).toHaveTextContent('Off');
    expect(header('base')).toHaveTextContent('OpenStreetMap');
    expect(header('filters').textContent).toBe('filters');
  });

  it('remembers each group on its own', () => {
    show(group('links'), group('overlays'));
    fireEvent.click(header('links'));
    fireEvent.click(header('overlays'));
    cleanup();
    show(group('links'), group('overlays'));
    expect(header('links')).toHaveAttribute('aria-expanded', 'false');
    expect(header('overlays')).toHaveAttribute('aria-expanded', 'true');
  });

  it('falls back to the default on an unreadable saved value', () => {
    localStorage.setItem(OPEN_KEY, '{broken');
    show(group('links'), group('overlays'));
    expect(header('links')).toHaveAttribute('aria-expanded', 'true');
    expect(header('overlays')).toHaveAttribute('aria-expanded', 'false');
  });
});
