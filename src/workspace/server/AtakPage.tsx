/** Global Settings › ATAK feed: the Cursor-on-Target feed for ATAK clients (ServiceGroups). Admins only; sends nothing on the mesh. */
import { useTranslation } from 'react-i18next';
import { CotGroup } from './ServiceGroups';
import ServerFrame from './ServerFrame';

export default function AtakPage() {
  const { t } = useTranslation();
  return (
    <ServerFrame categoryId="atak" title={t('workspace.server.nav.atak')} scope={t('workspace.server.scope_admins')} icon="map" gate="admin">
      <CotGroup />
    </ServerFrame>
  );
}
