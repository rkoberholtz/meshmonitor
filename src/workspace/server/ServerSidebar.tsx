/**
 * The Global Settings list (s13n0 `server_sidebar`; boards b-set-d7-server, r4 and
 * 13-16): on desktop the sidebar beside a Server page, on phone the Server
 * page under You (s13n7), one row per category with its icon. Both group the
 * categories and list only what the user can open (`useServerGroups`, s13n2).
 * Under the open page the sidebar lists its sections, which fold away.
 * The sidebar's Find a setting opens settings search, which covers every page.
 */
import { useEffect, useId, useState } from 'react';
import { Link, matchPath, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import TwoLineRow from '../patterns/TwoLineRow';
import StateView from '../patterns/StateView';
import YouPageFrame from '../you/YouPageFrame';
import { goToSection, usePageSections } from '../settings/kit/pageSections';
import { isMac } from '../settings/kit/useFieldRegistry';
import { useShellDevices } from '../shell/shellDevices';
import { useServerGroups } from './serverEntries';
import shell from '../shell/DeviceSidebar.module.css';
import you from '../you/YouHome.module.css';
import styles from './Server.module.css';

export function ServerSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const groups = useServerGroups();
  const { openSettingsSearch } = useShellDevices();
  const sections = usePageSections();
  const [folded, setFolded] = useState(false);
  const { pathname } = useLocation();
  // A tool's pages also live at its Classic URL: /automations/:id is one rule.
  const isOn = (to: string) => [to, to.replace('/overview', '')].some((p) => matchPath(`${p}/*`, pathname));
  // Another page starts unfolded.
  useEffect(() => setFolded(false), [pathname]);
  return (
    <aside className={shell.sidebar} aria-label={t('nav.global_settings')}>
      <div className={shell.head}>
        <div className={shell.headText}>
          <h2 className={shell.title}>{t('nav.global_settings')}</h2>
          <p className={shell.status}>{t('workspace.server.sidebar_scope')}</p>
        </div>
      </div>
      <div className={shell.body}>
        {openSettingsSearch && (
          <button type="button" className={shell.search} onClick={() => openSettingsSearch()}>
            <UiIcon name="search" size={16} />
            <span className={shell.label}>{t('workspace.server.find_setting')}</span>
            <kbd className={shell.kbd}>{t(isMac() ? 'workspace.settings.search.shortcut_mac' : 'workspace.settings.search.shortcut_other')}</kbd>
          </button>
        )}
        {groups.map((g) => (
          <section key={g.group} className={styles.navGroup}>
            <h3 className={styles.navTitle} id={`${id}-${g.group}`}>{g.title}</h3>
            <ul className={shell.list} aria-labelledby={`${id}-${g.group}`}>
              {g.entries.map((e) => {
                const on = isOn(e.to);
                const open = on && sections.length > 1;
                return (
                <li key={e.key} className={styles.navItem}>
                  <Link to={e.to} className={`${shell.row} ${on ? shell.on : ''}`} aria-current={on ? 'page' : undefined} onClick={onNavigate}>
                    <span className={shell.label}>{e.label}</span>
                  </Link>
                  {open && (
                    <button
                      type="button"
                      className={styles.navFold}
                      aria-expanded={!folded}
                      aria-controls={`${id}-sections`}
                      aria-label={t('workspace.server.page_sections', { name: e.label })}
                      onClick={() => setFolded((f) => !f)}
                    >
                      <UiIcon name={folded ? 'chevronRight' : 'chevronDown'} size={16} />
                    </button>
                  )}
                  {open && !folded && (
                    <ul className={styles.navSections} id={`${id}-sections`} aria-label={t('workspace.server.page_sections', { name: e.label })}>
                      {sections.map((s) => (
                        <li key={s.id}>
                          <button
                            type="button"
                            className={`${shell.row} ${styles.navSection}`}
                            onClick={() => {
                              onNavigate?.();
                              goToSection(s);
                            }}
                          >
                            <span className={shell.label}>{s.title}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </aside>
  );
}

/** Phone: `/server` (13-16). */
export function ServerList() {
  const { t } = useTranslation();
  const id = useId();
  const groups = useServerGroups();
  return (
    <YouPageFrame title={t('nav.global_settings')} back={{ label: t('workspace.tabs.you'), to: '/you' }}>
      <p className={styles.listScope}>
        <UiIcon name="server" size={18} />
        <span>{t('workspace.server.list_scope')}</span>
      </p>
      {groups.length === 0 && <StateView kind="noPermission" />}
      {groups.map((g) => (
        <section key={g.group} aria-labelledby={`${id}-${g.group}`}>
          <h2 className={styles.listTitle} id={`${id}-${g.group}`}>{g.title}</h2>
          <div className={you.card}>
            {g.entries.map((e) => (
              <TwoLineRow
                key={e.key}
                to={e.to}
                leading={
                  <span className={you.icon} data-tone="server">
                    <UiIcon name={e.icon} size={20} />
                  </span>
                }
                title={e.label}
                trailing={<UiIcon name="chevronRight" size={18} />}
              />
            ))}
          </div>
        </section>
      ))}
      <p className={styles.listNote}>{t('workspace.server.list_note')}</p>
    </YouPageFrame>
  );
}
