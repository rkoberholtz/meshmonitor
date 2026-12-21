/**
 * Stops the page scrolling behind an open dialog or sheet.
 *
 * Every open dialog holds the lock; the page's own `overflow` comes back only
 * when the last one releases it. Each dialog used to save and restore
 * `document.body.style.overflow` itself, so two open at once that closed in
 * the reverse order restored "hidden" and left the page locked until reload.
 */
let holders = 0;
let saved = '';

/** Locks the page; call the returned function once to release this hold (more calls do nothing). */
export function lockBodyScroll(): () => void {
  if (holders === 0) {
    saved = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  holders += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders === 0) document.body.style.overflow = saved;
  };
}
