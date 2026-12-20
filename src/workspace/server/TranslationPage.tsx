/** Global Settings › Translation: the provider, its keys and the languages (ServiceGroups). Admins only; sends nothing on the mesh. */
import { useTranslation } from 'react-i18next';
import { TranslationGroup, KeysNote } from './ServiceGroups';
import ServerFrame from './ServerFrame';

export default function TranslationPage() {
  const { t } = useTranslation();
  return (
    <ServerFrame categoryId="translation" title={t('workspace.server.nav.translation')} scope={t('workspace.server.scope_admins')} icon="translate" gate="admin">
      <TranslationGroup />
      <KeysNote />
    </ServerFrame>
  );
}
