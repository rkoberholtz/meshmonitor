/**
 * The bar over the all-devices pages with the labelled menu: the four pages
 * used most as a switch, and the rest (with the install-wide ones) under More.
 * On one of those, More shows its name.
 */
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import { useOverviewTools, type OverviewTool } from '../overview/overviewTools';
import RowMenu from '../patterns/RowMenu';
import styles from './OverviewBar.module.css';

const MAIN = ['map', 'messages', 'telemetry', 'packets'];

/** The tool an all-devices URL belongs to; `/reports/…`, `/unified/…` and the like are the same pages without `/overview`. */
function currentTool(pathname: string, tools: OverviewTool[]): string | null {
  const path = `/${pathname.replace(/^\/(overview|unified)(?=\/|$)/, '').replace(/^\/+|\/+$/g, '')}`;
  if (path === '/') return 'map';
  return tools.find((tool) => {
    const own = tool.to.replace('/overview', '');
    return path === own || path.startsWith(`${own}/`);
  })?.key ?? null;
}

export default function OverviewBar() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { devices, install } = useOverviewTools();
  const tools = [...devices, ...install];
  const current = currentTool(pathname, tools);
  const label: Record<string, string> = {
    map: t('workspace.menu.view_map'),
    messages: t('workspace.menu.messages'),
    telemetry: t('workspace.menu.view_telemetry'),
    packets: t('workspace.menu.view_packets'),
  };
  const more = tools.filter((tool) => !MAIN.includes(tool.key));
  const open = more.find((tool) => tool.key === current);

  return (
    <nav className={styles.bar} aria-label={t('workspace.overview.all_devices')}>
      <div className={styles.views}>
        {devices.filter((tool) => MAIN.includes(tool.key)).map((tool) => (
          <Link key={tool.key} to={tool.to} className={styles.view} aria-current={tool.key === current ? 'page' : undefined}>
            {label[tool.key]}
          </Link>
        ))}
      </div>
      <RowMenu
        label={t('workspace.menu.more')}
        triggerClassName={`${styles.more} ${open ? styles.moreOn : ''}`}
        trigger={<>{open ? open.label : t('workspace.menu.more')}<UiIcon name="chevronDown" size={16} /></>}
        items={more.map((tool) => ({ key: tool.key, label: tool.label, icon: tool.icon, onSelect: () => void navigate(tool.to) }))}
      />
    </nav>
  );
}
