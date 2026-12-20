/**
 * @vitest-environment jsdom
 *
 * A pin of a page that was joined with another shows the page that holds it
 * now, once.
 */
import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

let stored: unknown;
vi.mock('../../prefs/useUserPreferences', () => ({ useUserPreference: () => [stored, vi.fn()] }));
vi.mock('../../../components/ToastContainer', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ authStatus: { authenticated: true } }) }));

const { usePins } = await import('../usePins');

describe('usePins', () => {
  it('follows joined pages and lists each once', () => {
    stored = ['lora', 'pki-dm', 'reliable-pki', 'tx-power', 'regions', 'required-repeaters'];
    expect(renderHook(() => usePins()).result.current.pins).toEqual(['lora', 'pki-dm', 'radio', 'path-scope']);
  });

  it('reads anything but a list as no pins', () => {
    stored = { a: 1 };
    expect(renderHook(() => usePins()).result.current.pins).toEqual([]);
  });
});
