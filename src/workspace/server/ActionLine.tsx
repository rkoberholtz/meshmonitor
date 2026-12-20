import type { ReactNode } from 'react';
import pages from '../settings/categories/SettingsPages.module.css';
import styles from './Server.module.css';

/** A row whose control is a button: its label, value and help, then the button. */
export default function ActionLine({ label, value, help, children }: { label: string; value?: string; help?: ReactNode; children: ReactNode }) {
  return (
    <div className={pages.infoRow}>
      <div className={pages.infoText}>
        <span className={pages.infoLabel}>{label}</span>
        {value && <span className={styles.bigValue}>{value}</span>}
        {help && <span className={pages.infoHelp}>{help}</span>}
      </div>
      {children}
    </div>
  );
}
