/**
 * @vitest-environment jsdom
 *
 * Sheet side="top": a picker opened from a header drops down from under that
 * header (or under the opener, when it is not in a header), not up from the
 * bottom of the screen. An upward swipe on its grip closes it, as do Esc,
 * the backdrop and Close.
 */
import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWorkspace } from '../../test/renderWorkspace';
import Sheet from '../Sheet';

function rect(el: Element, bottom: number) {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ top: 0, bottom, left: 0, right: 0, width: 0, height: bottom, x: 0, y: 0, toJSON: () => ({}) } as DOMRect);
}

function Host({ inHeader = true, onClose = () => {} }: { inHeader?: boolean; onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  const opener = <button type="button" onClick={() => setOpen(true)}>Pick</button>;
  return (
    <>
      {inHeader ? <header data-testid="bar">{opener}</header> : <div data-testid="bar">{opener}</div>}
      <Sheet open={open} side="top" onClose={() => { onClose(); setOpen(false); }} title="Channels">
        <a href="#x">first</a>
      </Sheet>
    </>
  );
}

function open(press = true) {
  const button = screen.getByRole('button', { name: 'Pick' });
  if (press) fireEvent.pointerDown(button);
  else button.focus();
  fireEvent.click(button);
  return screen.getByRole('dialog', { name: 'Channels' });
}

describe('Sheet side="top"', () => {
  it('docks at the top on a phone and on desktop', () => {
    for (const phone of [true, false]) {
      const { unmount } = renderWorkspace(<Host />, { phone });
      expect(open()).toHaveAttribute('data-side', 'top');
      unmount();
    }
  });

  it('opens just under the header holding the button that was tapped', () => {
    renderWorkspace(<Host />, { phone: true });
    rect(screen.getByTestId('bar'), 64);
    rect(screen.getByRole('button', { name: 'Pick' }), 40);
    expect(open().style.top).toBe('64px');
  });

  it('opens under the focused button when opened from the keyboard', () => {
    renderWorkspace(<Host />, { phone: true });
    rect(screen.getByTestId('bar'), 72);
    expect(open(false).style.top).toBe('72px');
  });

  it('opens under the button itself when the button is not in a header', () => {
    renderWorkspace(<Host inHeader={false} />, { phone: true });
    rect(screen.getByTestId('bar'), 300);
    rect(screen.getByRole('button', { name: 'Pick' }), 180);
    expect(open().style.top).toBe('180px');
  });

  it('never opens lower than half the screen', () => {
    renderWorkspace(<Host inHeader={false} />, { phone: true });
    rect(screen.getByRole('button', { name: 'Pick' }), window.innerHeight - 10);
    expect(open().style.top).toBe('0px');
  });

  it('an upward swipe on the grip closes it; a downward one does not', () => {
    const onClose = vi.fn();
    renderWorkspace(<Host onClose={onClose} />, { phone: true });
    open();
    const grip = screen.getByTestId('sheet-grip');
    fireEvent.pointerDown(grip, { clientY: 300 });
    fireEvent.pointerUp(grip, { clientY: 340 });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(grip, { clientY: 300 });
    fireEvent.pointerUp(document.body.lastElementChild!, { clientY: 250 });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('an upward drag in the list scrolls it instead of closing', () => {
    const onClose = vi.fn();
    renderWorkspace(<Host onClose={onClose} />, { phone: true });
    open();
    const first = screen.getByRole('link', { name: 'first' });
    fireEvent.pointerDown(first, { clientY: 300 });
    fireEvent.pointerUp(first, { clientY: 200 });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('Esc, the backdrop and Close still close it', () => {
    const onClose = vi.fn();
    renderWorkspace(<Host onClose={onClose} />, { phone: true });
    open();
    fireEvent.keyDown(document, { key: 'Escape' });
    open();
    fireEvent.click(screen.getByTestId('sheet-backdrop'));
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('a bottom sheet keeps its top handle and no grip', () => {
    renderWorkspace(<Sheet open onClose={() => {}} title="Info">x</Sheet>, { phone: true });
    expect(screen.getByRole('dialog')).toHaveAttribute('data-side', 'bottom');
    expect(screen.queryByTestId('sheet-grip')).toBeNull();
  });
});
