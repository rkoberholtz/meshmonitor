/**
 * PhoneHeader (#6365 consistency pass): the one phone page header.
 *
 * Large (default): a bar with Back (a chevron and the parent's name) and up to
 * two actions, then the page's 24 px heading. When the heading scrolls under
 * the bar, the title takes the parent's place there. Compact: the 18 px title
 * and one subtitle line inside the bar, for conversations, the map and live
 * packet views.
 *
 * Back keeps the parent's name as its accessible name even when only the
 * chevron is drawn (the name does not fit, the title holds the bar, or the
 * header is Compact).
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { UiIcon } from '../../components/icons';
import styles from './PhoneHeader.module.css';

export type PhoneHeaderBack =
  | { to: string; label: string; testId?: string }
  | { onClick(): void; label: string; testId?: string };

export interface PhoneHeaderProps {
  form?: 'large' | 'compact';
  back?: PhoneHeaderBack;
  title: ReactNode;
  /** A shorter title for the bar once the heading has scrolled away. */
  barTitle?: ReactNode;
  subtitle?: ReactNode;
  /** Actions at the end of the bar. */
  end?: ReactNode;
  /** The page's own class for where the bar sits (sticky offset, margins). */
  className?: string;
  /** The page's own class for the heading block (its padding). */
  headClassName?: string;
}

function BackControl({ back, iconOnly = false }: { back: PhoneHeaderBack; iconOnly?: boolean }) {
  const ref = useRef<HTMLElement | null>(null);
  const [fits, setFits] = useState(true);
  useLayoutEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>(`.${styles.parent.split(' ')[0]}`);
    if (!el) return undefined;
    const check = () => setFits(el.scrollWidth <= el.clientWidth);
    check();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [back.label]);
  const inner = (
    <>
      <UiIcon name="back" size={22} />
      <span className={styles.parent}>{back.label}</span>
    </>
  );
  const common = { className: styles.back, 'data-fits': fits && !iconOnly ? undefined : 'false', 'data-testid': back.testId };
  return 'to' in back ? (
    <Link ref={(n) => { ref.current = n; }} to={back.to} {...common}>{inner}</Link>
  ) : (
    <button ref={(n) => { ref.current = n; }} type="button" onClick={back.onClick} {...common}>{inner}</button>
  );
}

export function PhoneHeader({ form = 'large', back, title, barTitle, subtitle, end, className, headClassName }: PhoneHeaderProps) {
  const head = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const [stuck, setStuck] = useState(false);

  useLayoutEffect(() => {
    if (form !== 'large' || !head.current || typeof IntersectionObserver === 'undefined') return undefined;
    const barBottom = Math.max(0, Math.round(bar.current?.getBoundingClientRect().bottom ?? 0));
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e) return;
        // Off screen below the bar (a long page not yet scrolled) is not "scrolled away".
        setStuck(!e.isIntersecting && e.boundingClientRect.top < barBottom);
      },
      { rootMargin: `-${barBottom}px 0px 0px 0px`, threshold: 0 },
    );
    io.observe(head.current);
    return () => io.disconnect();
  }, [form]);

  const barCls = className ? `${styles.bar} ${className}` : styles.bar;

  if (form === 'compact') {
    return (
      <header ref={bar} className={barCls} data-form="compact">
        {/* Compact keeps the bar for the title: Back is the chevron alone, still named. */}
        {back && <BackControl back={back} iconOnly />}
        <div className={styles.compactText}>
          <h1 className={styles.compactTitle}>{title}</h1>
          {subtitle && <p className={styles.compactSubtitle}>{subtitle}</p>}
        </div>
        {end && <div className={styles.end}>{end}</div>}
      </header>
    );
  }

  return (
    <>
      <header ref={bar} className={barCls} data-form="large" data-stuck={stuck || undefined}>
        {back && <BackControl back={back} />}
        <span className={styles.spacer} />
        {stuck && <span className={styles.barTitle} aria-hidden="true">{barTitle ?? title}</span>}
        {end && <div className={styles.end}>{end}</div>}
      </header>
      <div ref={head} className={headClassName ? `${styles.head} ${headClassName}` : styles.head}>
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
    </>
  );
}
