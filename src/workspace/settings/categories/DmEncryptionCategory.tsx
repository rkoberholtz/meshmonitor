/**
 * Direct message encryption: PKI DM decryption and Reliable PKI, one page
 * about one subject. Each part shows under the grant its own page had, and is
 * view only without its own write grant.
 */
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../../contexts/AuthContext';
import type { CategoryProps } from '../categories';
import { SettingsCategoryContext } from '../kit/useFieldRegistry';
import PkiDmCategory from './PkiDmCategory';
import ReliablePkiCategory from './ReliablePkiCategory';
import pages from './SettingsPages.module.css';

function Part({ title, readOnly, children }: { title: string; readOnly: boolean; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h2 className={pages.partTitle} id={id}>{title}</h2>
      <SettingsCategoryContext.Provider value={{ categoryId: 'pki-dm', readOnly }}>{children}</SettingsCategoryContext.Provider>
    </section>
  );
}

export default function DmEncryptionCategory(props: CategoryProps) {
  const { t } = useTranslation();
  const { hasPermission } = useAuth();
  const { sourceId } = props;
  const decryptOff = !hasPermission('configuration', 'write', { sourceId });
  const reliableOff = !hasPermission('settings', 'write', { sourceId });
  return (
    <>
      {hasPermission('configuration', 'read', { sourceId }) && (
        <Part title={t('workspace.settings.label.pki_dm')} readOnly={decryptOff}>
          <PkiDmCategory {...props} readOnly={decryptOff} />
        </Part>
      )}
      {hasPermission('settings', 'read', { anySource: true }) && (
        <Part title={t('settings.reliable_pki.title')} readOnly={reliableOff}>
          <ReliablePkiCategory />
        </Part>
      )}
    </>
  );
}
