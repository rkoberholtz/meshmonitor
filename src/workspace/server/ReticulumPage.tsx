/**
 * Global Settings › Reticulum: the destination retention cap, for every
 * Reticulum device (settings:write, as today). Sends nothing.
 */
import { useTranslation } from 'react-i18next';
import SettingGroup from '../settings/kit/SettingGroup';
import { AutoNumber } from '../settings/categories/autosave';
import ServerFrame from './ServerFrame';

/** Today's ReticulumRetentionSection: an unset or invalid cap reads as the server's default, 2000. */
const DEFAULT_DESTINATIONS_MAX = 2000;
const destinationsMax = (raw?: string) => {
  const n = raw ? parseInt(raw, 10) : NaN;
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_DESTINATIONS_MAX;
};

export default function ReticulumPage() {
  const { t } = useTranslation();
  return (
    <ServerFrame categoryId="reticulum" title={t('workspace.server.nav.reticulum')} scope={t('workspace.server.general_scope')} icon="network" gate="write">
      <SettingGroup title={t('reticulum.settings.title', 'Reticulum Settings')}>
        <AutoNumber
          k="reticulum_destinations_max"
          id="general.reticulum_destinations_max"
          label={t('reticulum.settings.destinations_max_label', 'Destination retention cap')}
          help={t(
            'reticulum.settings.destinations_max_description',
            'Maximum announced destinations kept per source. Once a source exceeds this, the oldest non-favorite destinations are pruned. Favorites are never pruned. This cap applies to every Reticulum source.',
          )}
          min={1}
          max={100000}
          parse={destinationsMax}
        />
      </SettingGroup>
    </ServerFrame>
  );
}
