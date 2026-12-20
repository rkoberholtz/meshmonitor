/**
 * The phone Overview Home: `/overview` below 768 px, under the shell's
 * "Overview ▾" header. The all-devices pages as a list, then the devices as
 * the switcher lists them (DeviceRows), so the Overview looks like the rest of
 * the shell. The install-wide tools are in Global Settings, from More.
 *
 * The map's node count is today's deduplicated Unified count (`useUnifiedStatus`,
 * the hook and poll Classic's Dashboard uses). Nothing here sends.
 */
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import { useUnifiedStatus } from '../../hooks/useDashboardData';
import TwoLineRow from '../patterns/TwoLineRow';
import { DeviceRows } from '../shell/DeviceSwitcherSheet';
import { useShellDevices } from '../shell/shellDevices';
import { useOverviewTools } from './overviewTools';
import styles from './OverviewHome.module.css';

const SUBTITLES: Record<string, string> = {
  dashboard: 'workspace.overview.dashboard_sub',
  packets: 'workspace.overview.packets_sub',
  analysis: 'workspace.overview.analysis_sub',
};

export default function OverviewHome() {
  const { t } = useTranslation();
  const { devices } = useOverviewTools();
  const { sources } = useShellDevices();
  const nodes = useUnifiedStatus()?.nodeCount;
  const short: Record<string, string> = {
    map: t('workspace.menu.view_map'),
    messages: t('workspace.menu.messages'),
    telemetry: t('workspace.menu.view_telemetry'),
    packets: t('workspace.menu.view_packets'),
  };

  const subtitle = (key: string) => {
    if (key === 'map') return nodes !== undefined ? t('workspace.overview.nodes', { count: nodes }) : null;
    return SUBTITLES[key] ? t(SUBTITLES[key]) : null;
  };

  const monitor = t('workspace.menu.monitor');
  const devicesTitle = t('workspace.shell.devices');
  return (
    <div className={styles.page}>
      <h2 className={styles.label}>{monitor}</h2>
      <nav className={styles.card} aria-label={monitor}>
        {devices.map((tool) => (
          <TwoLineRow
            key={tool.key}
            to={tool.to}
            leading={<span className={styles.icon}><UiIcon name={tool.icon} size={20} /></span>}
            title={short[tool.key] ?? tool.label}
            subtitle={subtitle(tool.key) ?? undefined}
            trailing={<UiIcon name="chevronRight" size={18} />}
          />
        ))}
      </nav>
      <h2 className={styles.label}>{devicesTitle}</h2>
      <nav className={styles.card} aria-label={devicesTitle}>
        <DeviceRows sources={sources} openId={null} />
      </nav>
    </div>
  );
}
