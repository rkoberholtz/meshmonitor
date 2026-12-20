/**
 * Global Settings › Map data: where the positions, terrain and overlays on the
 * maps come from. Position estimation and solar are view only for a settings
 * writer (JobGroups); elevation, ducting and flight matching are admins only,
 * as today, so nothing of theirs is drawn for others.
 *
 * Mesh impact: none. Estimation reads stored data; the rest asks web services.
 */
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import { PositionEstimationGroup, SolarGroup } from './JobGroups';
import { AdsbGroup, DuctingGroup, ElevationGroup, KeysNote } from './ServiceGroups';
import ServerFrame from './ServerFrame';
import { useServerAccess } from './serverEntries';
import styles from './Server.module.css';

export default function MapDataPage() {
  const { t } = useTranslation();
  const { isAdmin } = useServerAccess();
  return (
    <ServerFrame categoryId="map-data" title={t('workspace.server.nav.map_data')} scope={t('workspace.server.general_scope')} icon="globe" gate="write" readOnly={!isAdmin}>
      {!isAdmin && (
        <p className={styles.pageNote}>
          <UiIcon name="info" size={16} />
          <span>{t('workspace.server.admin_note')}</span>
        </p>
      )}
      <PositionEstimationGroup />
      {isAdmin && (
        <>
          <ElevationGroup />
          <DuctingGroup />
          <AdsbGroup />
        </>
      )}
      <SolarGroup />
      {isAdmin && <KeysNote />}
    </ServerFrame>
  );
}
