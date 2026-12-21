/**
 * @vitest-environment jsdom
 *
 * An open sheet or dialog stops the page scrolling behind it. When two are
 * open at once and close in either order, the page scrolls again after the
 * last one closes: a lock must not be left on (it stayed on until the app was
 * restarted, e.g. a Home Screen app on iOS).
 */
import { describe, it, expect, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import Sheet from '../Sheet';
import Modal from '../../../components/common/Modal';

afterEach(() => {
  document.body.style.overflow = '';
});

function sheets(a: boolean, b: boolean) {
  return (
    <>
      <Sheet open={a} onClose={() => {}} title="A">
        <p>a</p>
      </Sheet>
      <Sheet open={b} onClose={() => {}} title="B">
        <p>b</p>
      </Sheet>
    </>
  );
}

describe('the page scroll lock', () => {
  it('a sheet locks the page while open and unlocks it on close', () => {
    const { rerender } = render(sheets(true, false));
    expect(document.body.style.overflow).toBe('hidden');
    rerender(sheets(false, false));
    expect(document.body.style.overflow).toBe('');
  });

  it('two sheets closed in the order they opened leave the page scrolling', () => {
    const { rerender } = render(sheets(true, false));
    rerender(sheets(true, true));
    rerender(sheets(false, true));
    expect(document.body.style.overflow).toBe('hidden');
    rerender(sheets(false, false));
    expect(document.body.style.overflow).toBe('');
  });

  it('two sheets closed in the reverse order leave the page scrolling', () => {
    const { rerender } = render(sheets(true, false));
    rerender(sheets(true, true));
    rerender(sheets(true, false));
    expect(document.body.style.overflow).toBe('hidden');
    rerender(sheets(false, false));
    expect(document.body.style.overflow).toBe('');
  });

  it('a Classic dialog and a sheet together unlock once both close', () => {
    const view = (m: boolean, s: boolean) => (
      <>
        <Modal isOpen={m} onClose={() => {}} title="M">
          <p>m</p>
        </Modal>
        <Sheet open={s} onClose={() => {}} title="S">
          <p>s</p>
        </Sheet>
      </>
    );
    const { rerender } = render(view(true, false));
    rerender(view(true, true));
    rerender(view(false, true));
    rerender(view(false, false));
    expect(document.body.style.overflow).toBe('');
  });

  it('keeps a page’s own overflow setting once everything closes', () => {
    document.body.style.overflow = 'clip';
    const { rerender } = render(sheets(true, false));
    rerender(sheets(true, true));
    rerender(sheets(false, true));
    rerender(sheets(false, false));
    expect(document.body.style.overflow).toBe('clip');
  });
});
