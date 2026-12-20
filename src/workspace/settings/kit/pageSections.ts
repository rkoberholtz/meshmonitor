/**
 * The titled sections of the open Global Settings page, in page order, for the
 * list beside it. SettingGroup reports itself while it is on a page that asks
 * for it (ServerFrame), so the list never names a section that is not there.
 */
import { createContext, useContext, useLayoutEffect, useSyncExternalStore, type RefObject } from 'react';

export interface PageSection {
  id: string;
  title: string;
  el: HTMLElement;
}

/** True under a page whose sections are listed. */
export const PageSectionsContext = createContext(false);

let sections: PageSection[] = [];
const listeners = new Set<() => void>();
const set = (next: PageSection[]) => {
  sections = next;
  listeners.forEach((l) => l());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function useReportSection(id: string, title: string | undefined, ref: RefObject<HTMLElement | null>): void {
  const listed = useContext(PageSectionsContext);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!listed || !title || !el) return;
    set([...sections, { id, title, el }].sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)));
    return () => set(sections.filter((s) => s.id !== id));
  }, [listed, id, title, ref]);
}

export const usePageSections = () => useSyncExternalStore(subscribe, () => sections);

export function goToSection({ el }: PageSection): void {
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  // Keyboard and screen reader users continue from there.
  el.focus({ preventScroll: true });
}
