/**
 * @vitest-environment jsdom
 *
 * The shared Switch: one 44 × 26 control for every on/off setting. jsdom has
 * no layout; the size is checked in a browser.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Switch } from '../Switch';
import styles from '../Switch.module.css';

describe('Switch', () => {
  it('is a checkbox with the switch role and the shared class', () => {
    render(<Switch checked={false} onChange={() => {}} aria-label="LED heartbeat" />);
    const s = screen.getByRole('switch', { name: 'LED heartbeat' });
    expect(s).toHaveAttribute('type', 'checkbox');
    expect(s).toHaveClass(styles.switch);
    expect(s).not.toBeChecked();
  });

  it('reports the new state as a boolean', async () => {
    const onChange = vi.fn();
    render(<Switch checked onChange={onChange} aria-label="Sync" />);
    await userEvent.click(screen.getByRole('switch', { name: 'Sync' }));
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('a disabled switch does not change', async () => {
    const onChange = vi.fn();
    render(<Switch checked={false} disabled onChange={onChange} aria-label="Locked" />);
    await userEvent.click(screen.getByRole('switch', { name: 'Locked' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
