/**
 * @vitest-environment jsdom
 *
 * The shared Button: four kinds and two sizes from one stylesheet, so a
 * "Cancel" looks the same on every page. jsdom has no layout; sizes are
 * checked in a browser.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from '../Button';
import { buttonClass } from '../buttonClass';
import styles from '../Button.module.css';

describe('Button', () => {
  it('is a secondary, medium, type="button" button by default', () => {
    render(<Button>Cancel</Button>);
    const b = screen.getByRole('button', { name: 'Cancel' });
    expect(b).toHaveAttribute('type', 'button');
    expect(b).toHaveClass(styles.button);
    expect(b).not.toHaveClass(styles.primary);
    expect(b).not.toHaveClass(styles.small);
  });

  it.each([
    ['primary', 'primary'],
    ['danger', 'danger'],
    ['dangerSolid', 'dangerSolid'],
    ['plain', 'plain'],
  ] as const)('kind %s adds its class', (kind, cls) => {
    render(<Button kind={kind}>Go</Button>);
    expect(screen.getByRole('button', { name: 'Go' })).toHaveClass(styles.button, styles[cls]);
  });

  it('small size, extra class and submit type pass through', () => {
    render(<Button size="small" className="extra" type="submit">Save</Button>);
    const b = screen.getByRole('button', { name: 'Save' });
    expect(b).toHaveClass(styles.small, 'extra');
    expect(b).toHaveAttribute('type', 'submit');
  });

  it('a disabled button does not fire', async () => {
    const onClick = vi.fn();
    render(<Button disabled onClick={onClick}>Delete</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('buttonClass styles a link the same way', () => {
    expect(buttonClass('primary', 'small')).toBe(`${styles.button} ${styles.primary} ${styles.small}`);
    expect(buttonClass()).toBe(styles.button);
  });
});
