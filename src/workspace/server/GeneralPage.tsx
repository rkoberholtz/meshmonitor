/**
 * Global Settings › General: how the app looks and where it opens, for
 * everyone. The Layout card (board r4-server-general, Task 1.8) and the
 * Default Landing Page (as today's Appearance section). Admins only. Every row
 * saves as you go (`POST /api/settings`).
 */
import { useTranslation } from 'react-i18next';
import { useSettings } from '../../contexts/SettingsContext';
import SettingGroup from '../settings/kit/SettingGroup';
import { AutoSelect } from '../settings/categories/autosave';
import { useShellDevices } from '../shell/shellDevices';
import { text } from '../you/preferences/prefValues';
import GeneralLayoutCard from './GeneralLayoutCard';
import ServerFrame from './ServerFrame';

export default function GeneralPage() {
  const { t } = useTranslation();
  return (
    <ServerFrame categoryId="general" title={t('workspace.server.general')} scope={t('workspace.server.general_scope')} icon="settings" gate="admin">
      <GeneralLayoutCard />
      <LandingRow />
    </ServerFrame>
  );
}

function LandingRow() {
  const { t } = useTranslation();
  const s = useSettings();
  const { sources } = useShellDevices();
  return (
    <SettingGroup title={t('workspace.server.landing')}>
      <AutoSelect
        stacked
        k="defaultLandingPage"
        id="general.defaultLandingPage"
        label={t('settings.default_landing_page_label', 'Default Landing Page')}
        help={t('settings.default_landing_page_description', 'Page shown to users at the root URL. The Sources button always returns to the Unified view.')}
        options={[
          { value: 'unified', label: t('settings.default_landing_page_unified', 'Unified View (default)') },
          { value: 'unified-messages', label: t('settings.default_landing_page_unified_messages', 'Unified Messages') },
          { value: 'unified-telemetry', label: t('settings.default_landing_page_unified_telemetry', 'Unified Telemetry') },
          { value: 'map-analysis', label: t('settings.default_landing_page_map_analysis', 'Map Analysis') },
          { value: 'reports', label: t('settings.default_landing_page_reports', 'Reports') },
          ...sources.map((src) => ({ value: src.id, label: src.name })),
        ]}
        parse={text(s.defaultLandingPage)}
        onSaved={(v) => s.setDefaultLandingPage(v)}
      />
    </SettingGroup>
  );
}

