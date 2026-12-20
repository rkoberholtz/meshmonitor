/** The parts Maintenance's pages share (Task 5.7): the page wrapper, its header and a row of buttons. */
import type { ReactNode } from 'react';
import { useRegisterField, useSettingsCategory } from '../kit/useFieldRegistry';
import { useSettingsHeader } from '../settingsDock';
import pages from './SettingsPages.module.css';
import styles from './Maintenance.module.css';

/** A Maintenance page's wrapper, with words after "On the radio". */
export function MaintenancePage({ scope, phoneTitle, children }: { scope?: string; phoneTitle?: string; children: ReactNode }) {
  useSettingsHeader(scope || phoneTitle ? { scope, phoneTitle } : null);
  // Phone styling keys off CategoryPage's <main data-phone>.
  return <div className={styles.page}>{children}</div>;
}

const NO_KEYWORDS: string[] = [];

/**
 * A row whose control is a button or a link (reload, create, the danger
 * actions), registered for settings search as `maintenance.<page>.<field>`.
 */
export function ActionRow({ id, label, help, sends, blocked, children }: {
  id: string;
  label: string;
  help?: ReactNode;
  /** The row's Sends line. */
  sends?: ReactNode;
  /** Why the row's buttons are off (today's reason). */
  blocked?: string | null;
  children: ReactNode;
}) {
  useRegisterField({ id, label, keywords: NO_KEYWORDS, categoryId: useSettingsCategory()?.categoryId ?? '' });
  return (
    <div className={pages.infoRow} data-setting-id={id}>
      <div className={pages.infoText}>
        <span className={pages.infoLabel}>{label}</span>
        {help && <span className={pages.infoHelp}>{help}</span>}
        {blocked && <span className={styles.blocked}>{blocked}</span>}
        {sends}
      </div>
      <div className={styles.actions}>{children}</div>
    </div>
  );
}
