/** A card of setting rows under an optional heading (b-set-d1). */
import { useId, useRef, type ReactNode } from 'react';
import { useReportSection } from './pageSections';
import styles from './kit.module.css';

export default function SettingGroup({ title, children }: { title?: string; children: ReactNode }) {
  const titleId = useId();
  const ref = useRef<HTMLElement>(null);
  useReportSection(titleId, title, ref);
  return (
    <section ref={ref} tabIndex={-1} className={styles.group} role="group" aria-labelledby={title ? titleId : undefined}>
      {title && <h2 className={styles.groupTitle} id={titleId}>{title}</h2>}
      <div className={styles.card}>{children}</div>
    </section>
  );
}
