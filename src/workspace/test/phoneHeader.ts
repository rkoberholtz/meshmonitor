/**
 * The bar of a PhoneHeader, from its page heading. A Large header's h1 sits in
 * the block under the bar; a Compact one's sits inside it.
 */
import styles from '../patterns/PhoneHeader.module.css';

export function phoneHeaderBar(heading: HTMLElement): HTMLElement {
  const inside = heading.closest('header');
  if (inside) return inside as HTMLElement;
  const block = heading.closest(`.${styles.head.split(' ')[0]}`);
  const bar = block?.previousElementSibling;
  if (!(bar instanceof HTMLElement) || bar.tagName !== 'HEADER') throw new Error('no PhoneHeader bar above this heading');
  return bar;
}
