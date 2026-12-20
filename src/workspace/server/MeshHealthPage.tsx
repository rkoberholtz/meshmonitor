/**
 * Global Settings › Mesh health: the jobs that look for problems on the mesh
 * and fill in what nodes are missing (JobGroups). View only for a settings
 * writer, but for the one key the server saves for them.
 *
 * Mesh impact: auto-enrichment's push to the device NodeDB; see JobGroups.
 */
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import { AutoEnrichmentGroup, MeshIssuesGroup } from './JobGroups';
import ServerFrame from './ServerFrame';
import { useServerAccess } from './serverEntries';
import styles from './Server.module.css';

export default function MeshHealthPage() {
  const { t } = useTranslation();
  const { isAdmin } = useServerAccess();
  return (
    <ServerFrame categoryId="mesh-health" title={t('workspace.server.nav.mesh_health')} scope={t('workspace.server.general_scope')} icon="activity" gate="write" readOnly={!isAdmin}>
      {!isAdmin && (
        <p className={styles.pageNote}>
          <UiIcon name="info" size={16} />
          <span>{t('workspace.server.jobs_admin_note')}</span>
        </p>
      )}
      <MeshIssuesGroup />
      <AutoEnrichmentGroup />
    </ServerFrame>
  );
}
