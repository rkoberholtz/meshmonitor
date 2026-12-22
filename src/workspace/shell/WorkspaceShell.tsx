/**
 * The Workspace frame (spec §5.3, D8).
 *
 * - Desktop (≥1024 px): device rail + sidebar + the page.
 * - Desktop, `workspace.navigation` = `menu`: a labelled main menu in the rail's
 *   place, and a list beside it only on pages that have one.
 * - 768–1023 px: the sidebar is an overlay drawer, opened from a button at the
 *   top of the rail and closed by Esc, the backdrop, or following a link.
 * - Phone (<768 px): PhoneShell's header, the page, and the tab bar.
 *
 * Rail and sidebar are fixed on the left; the page column starts after them,
 * and re-hosted Classic pages read that width as `--sidebar-width`, the offset
 * their own (hidden) sidebar used to set. So the window stays the scroller, as
 * in Classic.
 *
 * Message search (Task 2.6, note s10n5) belongs to the shell: the device
 * sidebar's field, the phone Home's pill and ⌘K / Ctrl+K open it for the open
 * Meshtastic-family device, as a dialog on desktop and a page on the phone.
 *
 * Settings search (Task 5.4, board b-set-d4-search) is the shell's too:
 * ⌘, / Ctrl+, anywhere, or "Search everywhere" from a settings list. One of
 * the two searches shows at a time (D9c).
 *
 * First run (board h6, Task 6.7): an admin on an install with no devices gets
 * FirstRun in place of the Overview's own pages (`/`, `/overview`,
 * `/overview/map`), with no sidebar; the rail keeps Add device.
 *
 * Also here (Task 9.1): today's config-issue banner over the page, and the
 * route error state (ShellRouteBoundary). And: the open device going away (Review Focus 4), the hashchange
 * that Classic's SectionNav needs after a client-side move to a `#section`,
 * and the forced password change after a recovery-code sign-in (Classic shows
 * it from UserMenu over every page): Task 6.1's form in a sheet that cannot
 * be dismissed, except on `/you/password`, which draws the same form itself.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import type { ComposeDraftStore } from '../../contexts/composeDraftStore';
import { matchPath, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../components/ToastContainer';
import { useAuth } from '../../contexts/AuthContext';
import { UiIcon } from '../../components/icons';
import { useDashboardSources } from '../../hooks/useDashboardData';
import SearchMessages from '../chat/SearchMessages';
import SettingsSearch from '../settings/SettingsSearch';
import { canReadMessages, isMeshtasticFamily, listFor } from './deviceTabs';
import DeviceRail from './DeviceRail';
import MainMenu, { type MenuLists } from './MainMenu';
import { useListPlacement } from './useListPlacement';
import ListPane from './ListPane';
import { useNavStyle } from './useNavStyle';
import DeviceSidebar, { type SidebarMode } from './DeviceSidebar';
import YouSidebar from '../you/YouSidebar';
import { ServerSidebar } from '../server/ServerSidebar';
import { ChangePasswordForm } from '../you/ChangePasswordPage';
import Sheet from '../patterns/Sheet';
import accountStyles from '../you/YouAccount.module.css';
import NewsAutoOpen from './NewsAutoOpen';
import PhoneShell from './PhoneShell';
import { isInstallToolPath } from '../server/serverEntries';
import OverviewSidebar from '../overview/OverviewSidebar';
import FirstRun from '../devices/FirstRun';
import ConfigBanner from '../patterns/ConfigBanner';
import ShellRouteBoundary from './ShellRouteBoundary';
import { useIsNarrowDesktop, useIsPhone } from './useIsPhone';
import { ShellDevicesContext } from './shellDevices';
import { useUnreadIndicatorEnabled, useWorkspaceSources } from './useWorkspaceSources';
import MeshCoreUnreadProbes from './MeshCoreUnreadProbes';
import styles from './WorkspaceShell.module.css';
import { isMeshCoreMqttFedSourceType } from '../../utils/meshcoreSourceTypes';

const RAIL = 72;
const SIDEBAR = 270;
/** The labelled main menu and the pane beside it (useNavStyle). */
const MENU = 232;
const PANE = 248;
/** The menu at 768–1023 px, names under the icons. */
const SLIM = 96;

function modeOf(pathname: string, sourceType: string | undefined, navMenu: boolean): SidebarMode {
  if (matchPath('/source/:id/settings/*', pathname) && !['meshcore', 'reticulum'].includes(sourceType ?? '') && !isMeshCoreMqttFedSourceType(sourceType)) {
    return 'settings';
  }
  // A MeshCore device's settings, its remote targets' too (Tasks 7.3, 7.4), and a Reticulum device's (Task 7.6).
  if ((sourceType === 'meshcore' || sourceType === 'reticulum') && matchPath('/source/:id/settings/*', pathname)) return 'settings';
  if (pathname.startsWith('/source/')) return 'device';
  // The labelled menu keeps the install-wide tools in Global Settings (useServerGroups).
  if (/^\/server(\/|$)/.test(pathname) || (navMenu && isInstallToolPath(pathname))) return 'server';
  if (/^\/(you|preferences)(\/|$)/.test(pathname)) return 'you';
  return 'overview';
}

/**
 * SectionNav scrolls on mount and on `hashchange`, but router navigation
 * (pushState/replaceState) never fires `hashchange`. Fire it after a
 * client-side move whose hash changed, so a sidebar category link scrolls.
 * Not on Back/Forward: the browser fires its own `hashchange` for a hash-only POP.
 */
function useHashChangeOnNavigate(hash: string) {
  const prev = useRef(hash);
  const navType = useNavigationType();
  useEffect(() => {
    if (prev.current === hash) return;
    prev.current = hash;
    if (hash && navType !== 'POP') window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, [hash, navType]);
}

/** The open device was removed (it was in the list, now it is not): go to the Overview and say so. */
function useLeaveRemovedSource(openId: string | null) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { data } = useDashboardSources();
  const seen = useRef<string | null>(null);
  useEffect(() => {
    if (!data || !openId) return;
    if (data.some((s) => s.id === openId)) {
      seen.current = openId;
    } else if (seen.current === openId) {
      seen.current = null;
      showToast(t('workspace.shell.device_removed'), 'warning');
      void navigate('/overview', { replace: true });
    }
  }, [data, openId, navigate, showToast, t]);
}

/** The last device opened, per viewer and browser (#6787). */
const LAST_DEVICE_KEY = 'mm.workspace.lastDevice';

function readLastDevice(): string | null {
  try {
    return window.localStorage.getItem(LAST_DEVICE_KEY);
  } catch {
    return null;
  }
}

export default function WorkspaceShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const location = useLocation();
  const { authStatus, refreshAuth, hasPermission } = useAuth();
  const isPhone = useIsPhone();
  const overviewDrafts = useRef(new Map<string, ComposeDraftStore>());
  const narrow = useIsNarrowDesktop();
  const listPlacement = useListPlacement();
  // The list opened as a column for this visit only, as "<device>:<list>"; leaving it ends the visit.
  const [peek, setPeek] = useState<string | null>(null);
  const { sources, openId, isLoading: sourcesLoading } = useWorkspaceSources();
  const { on: unreadBadges } = useUnreadIndicatorEnabled();
  const { data: allSources } = useDashboardSources();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  // Kept across relaunches (#6787): iOS often kills a Home Screen app, and a
  // session-only memory left the phone's DMs and Activity tabs disabled.
  const [lastId, setLastId] = useState<string | null>(readLastDevice);

  const source = sources.find((s) => s.id === openId);
  const navMenu = useNavStyle() === 'menu';
  const mode = modeOf(location.pathname, source?.type, navMenu);
  // A last-open device that was disabled since is not a Home to offer.
  const lastEnabled = sources.find((s) => s.id === lastId)?.status === 'disabled' ? null : lastId;
  const home = sources.find((s) => s.id === (openId ?? lastEnabled)) ?? null;
  const firstRun =
    authStatus?.authenticated === true &&
    authStatus.user?.isAdmin === true &&
    allSources?.length === 0 &&
    /^\/(overview(\/map)?\/?)?$/.test(location.pathname);
  // Today's config-issue banner over the page (17-03 / 17-10), and the route error state (17-04 / 17-11).
  const page = (
    <>
      <ConfigBanner />
      <ShellRouteBoundary>{firstRun ? <FirstRun /> : children}</ShellRouteBoundary>
    </>
  );

  useEffect(() => {
    if (!openId) return;
    setLastId(openId);
    try {
      window.localStorage.setItem(LAST_DEVICE_KEY, openId);
    } catch {
      // Storage blocked (private mode): the session memory still works.
    }
  }, [openId]);

  // App's gate (App.tsx canSearch), on the open device: messages:read or any channel_N:read.
  const searchable = !!source && isMeshtasticFamily(source.type);
  const canSearch = !!source && searchable && canReadMessages(hasPermission, source.id);
  const [searchOpen, setSearchOpen] = useState(false);
  // Settings search: closed (null), or open with these first words.
  const [settingsQuery, setSettingsQuery] = useState<string | null>(null);
  // Any navigation closes search: picking a result, switching device, or a tab (even the one under the phone page).
  useEffect(() => {
    setSearchOpen(false);
    setSettingsQuery(null);
  }, [location.key]);
  // App's ⌘K / Ctrl+K, with the same semantics (also from a text field). Caught on the window
  // before it reaches the document, so a re-hosted App does not open its own modal as well.
  useEffect(() => {
    if (!searchable) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        e.stopPropagation();
        if (canSearch) {
          setSettingsQuery(null);
          setSearchOpen((o) => !o);
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [searchable, canSearch]);
  const openSearch = canSearch
    ? () => {
        setSettingsQuery(null);
        setSearchOpen(true);
      }
    : null;
  // ⌘, / Ctrl+, toggles settings search everywhere in the Workspace (today's ConfigSearchHost chord), caught
  // on the window like ⌘K so a re-hosted page's own palette does not open as well. It opens only when no
  // other modal is up (a sheet, a confirm, message search): one layer at a time (D9c), so Escape closes one (CR).
  const settingsOpen = useRef(false);
  useEffect(() => {
    settingsOpen.current = settingsQuery !== null;
  }, [settingsQuery]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key === ',') {
        e.preventDefault();
        e.stopPropagation();
        if (settingsOpen.current) {
          setSettingsQuery(null);
        } else if (!document.querySelector('[role="dialog"][aria-modal="true"]')) {
          setDrawerOpen(false);
          setSettingsQuery('');
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  const openSettingsSearch = useCallback((query = '') => {
    setSearchOpen(false);
    setDrawerOpen(false);
    setSettingsQuery(query);
  }, []);
  const closeSettingsSearch = useCallback(() => setSettingsQuery(null), []);
  const settingsSearch = settingsQuery !== null && (
    <SettingsSearch sources={sources} openId={openId} phone={isPhone} initialQuery={settingsQuery} onClose={closeSettingsSearch} />
  );
  // Kept mounted per device, so the search survives close and reopen (today's SearchModal is always mounted).
  const search = canSearch && source && (
    <SearchMessages key={source.id} source={source} phone={isPhone} open={searchOpen} onClose={() => setSearchOpen(false)} />
  );

  useHashChangeOnNavigate(location.hash);
  useLeaveRemovedSource(openId);
  // Any navigation closes the drawer, and so does Esc.
  // A press on a slim menu item opens its list with the page instead; the page's own redirect keeps it.
  const listNext = useRef(false);
  const navType = useNavigationType();
  useEffect(() => {
    if (navType === 'REPLACE') return;
    setDrawerOpen(listNext.current);
    listNext.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- #6365 only a move to another page closes it
  }, [location.pathname]);
  const openerRef = useRef<HTMLElement | null>(null);
  const closeDrawer = (refocus: boolean) => {
    setDrawerOpen(false);
    if (refocus) (toggleRef.current ?? openerRef.current)?.focus();
  };
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeDrawer(true);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);
  // Focus moves into the drawer on open; Esc, the toggle and the backdrop give it back (a followed link leaves it on the new page).
  useEffect(() => {
    if (!drawerOpen) return;
    const drawer = document.getElementById('ws-drawer');
    const inside = drawer?.querySelector<HTMLElement>('a[href],button');
    if (inside) return inside.focus();
    // #ws-drawer is display: contents (no box, so no focus); fall back to its first child, the sidebar's own box.
    const box = drawer?.firstElementChild as HTMLElement | null | undefined;
    if (box) {
      box.tabIndex = -1;
      box.focus();
    }
  }, [drawerOpen]);

  // UserMenu's forced change, redrawn: no close, Esc or backdrop (Sheet portals to <body>).
  const forcedPasswordChange = authStatus?.passwordChangeRequired === true && location.pathname !== '/you/password' && (
    <Sheet open dismissible={false} onClose={() => {}} title={t('change_password.forced_title')}>
      <div className={accountStyles.sheetPad} data-phone={isPhone || undefined}>
        <ChangePasswordForm forced onClose={() => void refreshAuth()} />
      </div>
    </Sheet>
  );

  // The labelled menu needs something to list.
  const menu = navMenu && !isPhone && !firstRun;
  // Held upright, a tablet has no room for the full menu: names under icons, and the lists over the page.
  const slim = menu && narrow;
  const slimMenu = slim
    ? {
        open: drawerOpen,
        onList: (e: MouseEvent<HTMLElement>, here: boolean) => {
          openerRef.current = e.currentTarget;
          if (!here) {
            listNext.current = true;
            return;
          }
          e.preventDefault();
          if (drawerOpen) closeDrawer(true);
          else setDrawerOpen(true);
        },
      }
    : null;
  const onDevicePage = mode === 'device' || mode === 'settings';
  const list = mode === 'device' && source ? listFor(location.pathname, source.type) : null;
  // The full menu holds the open page's list under its entry, unless the viewer keeps lists in a
  // column, or opened it for this visit (All conversations…; `peek` names the list it was for).
  const column = !!list && !slim && (listPlacement.placement === 'column' || (peek !== null && peek === `${source?.id}:${list}`));
  // Device Configuration's list folds the same way on a Meshtastic-family or MeshCore device (Reticulum's menu is its own).
  const settingsFold = menu && !slim && mode === 'settings' && !!source && (isMeshtasticFamily(source.type) || source.type === 'meshcore');
  const settingsInMenu = settingsFold && listPlacement.placement === 'menu';
  const menuLists: MenuLists | null =
    menu && !slim
      ? {
          open: list && !column ? list : settingsInMenu ? 'settings' : null,
          onColumn: listPlacement.canColumn ? () => listPlacement.setPlacement('column') : undefined,
          onPeek: () => setPeek(here),
        }
      : null;
  const here = list ? `${source?.id}:${list}` : null;
  useEffect(() => {
    if (peek !== null && peek !== here) setPeek(null);
  }, [peek, here]);
  const foldList = () => {
    setPeek(null);
    if (listPlacement.placement === 'column') listPlacement.setPlacement('menu');
  };
  const showSidebar = !isPhone && !firstRun && (menu && !slim ? mode !== 'overview' && mode !== 'device' && !settingsInMenu : (!narrow || drawerOpen) && !(slim && (list || mode === 'overview')));
  // The rail grows by the left inset (a landscape cutout, #6804), so the frame does too.
  const menuWidth = slim ? SLIM : MENU;
  const width = slim ? SLIM : menu ? menuWidth + (showSidebar || column ? PANE : 0) : narrow ? RAIL : RAIL + SIDEBAR;
  const frame = {
    '--ws-frame-width': `calc(${width}px + env(safe-area-inset-left, 0px))`,
    ...(narrow && drawerOpen && { '--ws-drawer-z': 1101 }),
    ...(menu && { '--ws-rail-width': `calc(${menuWidth}px + env(safe-area-inset-left, 0px))`, '--ws-sidebar-width': `${PANE}px` }),
  } as CSSProperties;

  return (
    <ShellDevicesContext.Provider value={{ sources, loading: sourcesLoading, home, openSearch, openSettingsSearch, overviewDrafts: overviewDrafts.current }}>
      <MeshCoreUnreadProbes sources={sources} enabled={authStatus?.authenticated === true && unreadBadges} />
      {/* One tree for both layouts: only the chrome changes at 768 px, so the open page stays mounted. */}
      <div className={styles.shell} data-workspace-shell="" style={isPhone ? undefined : frame}>
        {menu && (
          <MainMenu
            sources={sources}
            source={(onDevicePage ? source : mode === 'overview' ? null : home) ?? null}
            openId={openId}
            onSearch={openSearch}
            slim={slimMenu}
            overview={mode === 'overview'}
            lists={menuLists}
          />
        )}
        {!isPhone && !menu && (
          <DeviceRail
            sources={sources}
            openId={openId}
            overviewActive={mode === 'overview'}
            firstRun={firstRun}
            drawerToggle={
              narrow && !firstRun && (
                <button
                  type="button"
                  ref={toggleRef}
                  className={styles.drawerButton}
                  aria-expanded={drawerOpen}
                  aria-controls="ws-drawer"
                  onClick={() => (drawerOpen ? closeDrawer(true) : setDrawerOpen(true))}
                >
                  <UiIcon name={drawerOpen ? 'close' : 'menu'} size={20} />
                  <span className={styles.srOnly}>
                    {t(drawerOpen ? 'workspace.shell.hide_sidebar' : 'workspace.shell.show_sidebar')}
                  </span>
                </button>
              )
            }
          />
        )}
        <div id="ws-drawer" style={{ display: 'contents' }}>
        {menu && list && source && (slim ? drawerOpen : column) && <ListPane kind={list} source={source} onFold={slim ? undefined : foldList} />}
        {showSidebar && mode === 'overview' && <OverviewSidebar sources={sources} onNavigate={() => setDrawerOpen(false)} />}
        {showSidebar && mode === 'you' && <YouSidebar onNavigate={() => setDrawerOpen(false)} />}
        {showSidebar && mode === 'server' && <ServerSidebar onNavigate={() => setDrawerOpen(false)} />}
        {showSidebar && mode !== 'overview' && mode !== 'you' && mode !== 'server' && (
          <DeviceSidebar
            mode={mode}
            source={source}
            onFold={settingsFold ? foldList : undefined}
            onNavigate={() => setDrawerOpen(false)}
            onSearch={openSearch}
          />
        )}
        </div>
        {!isPhone && narrow && drawerOpen && <div className={styles.backdrop} onClick={() => closeDrawer(true)} aria-hidden="true" />}
        {/* A div, not <main>: re-hosted pages bring their own <main>. */}
        <div className={isPhone ? `${styles.main} ${styles.phone}` : `${styles.main} ${styles.framed}`}>
          <PhoneShell phone={isPhone} sources={sources} openId={openId} home={home} mode={mode}>
            {page}
          </PhoneShell>
        </div>
      </div>
      {search}
      {settingsSearch}
      {forcedPasswordChange}
      {/* Same place in both layouts, so a resize across 768 px does not read news again. */}
      <NewsAutoOpen />
    </ShellDevicesContext.Provider>
  );
}
