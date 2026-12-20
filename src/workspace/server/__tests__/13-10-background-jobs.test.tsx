/**
 * @vitest-environment jsdom
 *
 * Boards 13-10 (desktop) and 13-26 (phone), Task 6.5: the server's jobs, now
 * on the page of their subject: Mesh health, Map data and Storage & cleanup.
 * settings:write opens them (s13n2); a viewer with settings:read only is
 * refused. These tests assert:
 * - the board and its Sends line, and that each row saves its own key through
 *   `POST /api/settings` as you go (push toggle, cron, position estimation,
 *   mesh issues, coverage, solar);
 * - that each status is read once on open, with no poll while nothing runs;
 * - that a writer who is not an admin sees the rows view only and the admin
 *   runs off, and that the keys a writer can change are held to the server's
 *   own key lists;
 * - that phone draws solar on the page.
 * Whether a save can start a run is not asserted here, apart from Recalculate
 * now and Refresh Now running once when asked.
 */
import { describe, it, expect } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expectBoard } from '../../test/boardChecks';
import { AUTO_ENRICHMENT_STATUS } from '../../__fixtures__/server';
import { ADMIN_ONLY_SETTINGS_KEYS, GLOBAL_ONLY_SETTINGS_KEYS, VALID_SETTINGS_KEYS, isSecretSettingKey } from '../../../server/constants/settings';
import { grants, renderPages, renderServer } from './serverHarness';

const PATH = '/server/mesh-health';
const MAP_DATA = '/server/map-data';
const SENDS = "Sends 1 NodeInfo request over the mesh per enriched node · at most 25 per run, 30 s apart; the rest wait for the next run. Leave off unless you need the radio's own NodeDB kept in sync.";
const settingsWrites = (log: { writes: Array<{ path: string; body?: unknown }> }) => log.writes.filter((w) => w.path === '/api/settings').map((w) => w.body);

describe('13-10 / 13-26 background jobs', () => {
  it.each([
    ['13-10-background-jobs', false],
    ['13-26-background-jobs', true],
  ])('%s shows the board', async (board, phone) => {
    const all = await renderPages(
      [
        [PATH, async () => { await screen.findByText(SENDS); await screen.findByText('Airtime TX ceiling (%)'); }],
        [MAP_DATA, async () => { await screen.findByLabelText('Calculation frequency'); await screen.findByRole('button', { name: 'Refresh Now' }); }],
        ['/server/storage', () => screen.findByLabelText('RF reception retention (days)')],
      ],
      { phone },
    );
    expectBoard(board, all);
  });

  it('the push toggle carries today\'s caps as its Sends line, and turning it off writes that one key', async () => {
    const { log } = renderServer(PATH);
    expect(await screen.findByText(SENDS)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: 'Also push corrections to the device NodeDB' }));
    await waitFor(() => expect(settingsWrites(log)).toContainEqual({ autoEnrichmentPushToNodeDb: 'false' }));
    expect(log.writes.some((w) => w.path.includes('run-now'))).toBe(false);
  });

  it('switching the schedule to cron sends the cron it will use with it', async () => {
    const { log } = renderServer(PATH);
    await screen.findByText(SENDS);
    fireEvent.click(screen.getByRole('radio', { name: 'Cron expression' }));
    await waitFor(() => expect(settingsWrites(log)).toContainEqual({ autoEnrichmentScheduleType: 'cron', autoEnrichmentCron: '0 */6 * * *' }));
  });

  it('a rejected schedule shows the server\'s words', async () => {
    renderServer(PATH, {
      fixtures: {
        'POST /api/settings': () => new Response(JSON.stringify({ success: false, error: 'autoEnrichmentCron must be a valid cron expression that fires at most once an hour', code: 'INVALID_AUTO_ENRICHMENT_CRON' }), { status: 400 }),
        'GET /api/settings/auto-enrichment/status': () => ({ success: true, data: { ...AUTO_ENRICHMENT_STATUS, scheduleType: 'cron', cron: '0 */6 * * *' } }),
      },
    });
    const cron = await screen.findByLabelText('Cron expression', { selector: 'input' });
    fireEvent.change(cron, { target: { value: '* * * * *' } });
    fireEvent.blur(cron);
    expect(await screen.findByText('autoEnrichmentCron must be a valid cron expression that fires at most once an hour')).toBeInTheDocument();
  });

  it('position estimation saves each field as its key; Recalculate now runs once', async () => {
    const { log } = renderServer('/server/map-data');
    const freq = await screen.findByLabelText('Calculation frequency');
    fireEvent.change(freq, { target: { value: '12' } });
    await waitFor(() => expect(settingsWrites(log)).toContainEqual({ position_estimation_frequency_hours: '12' }));
    const max = screen.getByLabelText('Maximum acceptable accuracy (km)');
    fireEvent.change(max, { target: { value: '3' } });
    fireEvent.blur(max);
    await waitFor(() => expect(settingsWrites(log)).toContainEqual({ position_estimation_max_uncertainty_km: '3' }));
    fireEvent.click(screen.getByRole('button', { name: 'Recalculate now' }));
    await waitFor(() => expect(log.writes.filter((w) => w.path === '/api/settings/position-estimation/run-now')).toHaveLength(1));
  });

  it('mesh issues: a threshold, a rule mute (with the legacy B7 key) and Run analysis now', async () => {
    const { log } = renderServer(PATH);
    const air = await screen.findByLabelText('Airtime TX ceiling (%)');
    fireEvent.change(air, { target: { value: '12' } });
    fireEvent.blur(air);
    await waitFor(() => expect(settingsWrites(log)).toContainEqual({ mesh_issues_air_util_tx_pct: '12' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /^A1 / }));
    await waitFor(() =>
      expect(settingsWrites(log)).toContainEqual({ mesh_issues_disabled_rules: 'A1_deprecated_role,B4_idle_router,C1_time_offset', mesh_issues_b7_enabled: 'true' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Run analysis now' }));
    await waitFor(() => expect(log.writes.filter((w) => w.path === '/api/analysis/mesh-issues/run-now')).toHaveLength(1));
  });

  it('coverage retention (Storage & cleanup) saves as you go', async () => {
    const { log } = renderServer('/server/storage');
    const days = await screen.findByLabelText('RF reception retention (days)');
    fireEvent.change(days, { target: { value: '14' } });
    fireEvent.blur(days);
    await waitFor(() => expect(settingsWrites(log)).toContainEqual({ coverage_retention_days: '14' }));
  });

  it('solar saves as you go', async () => {
    const { log } = renderServer(MAP_DATA);
    fireEvent.change(await screen.findByLabelText(/^Grid cell size/), { target: { value: '0.25' } });
    await waitFor(() => expect(settingsWrites(log)).toContainEqual({ solarMonitoringGridSize: '0.25' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Solar Monitoring' }));
    await waitFor(() => expect(settingsWrites(log)).toContainEqual({ solarMonitoringEnabled: '0' }));
  });

  it('Refresh Now starts one solar refresh', async () => {
    const { log } = renderServer('/server/map-data');
    const button = await screen.findByRole('button', { name: 'Refresh Now' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(log.writes.filter((w) => w.path === '/api/solar/refresh')).toHaveLength(1));
  });

  it.each([
    [PATH, ['/api/settings/auto-enrichment/status', '/api/analysis/mesh-issues/status']],
    [MAP_DATA, ['/api/settings/position-estimation/status']],
  ])('%s reads each status once on open: no poll while nothing runs', async (route, paths) => {
    const { log } = renderServer(route);
    await waitFor(() => expect(paths.every((p) => log.reads.includes(p))).toBe(true));
    await new Promise((r) => setTimeout(r, 100));
    for (const path of paths) expect(log.reads.filter((r) => r === path)).toHaveLength(1);
  });

  it('a settings writer who is not an admin: the rows are view only, the admin runs are off with today\'s reason, Run analysis now stays', async () => {
    const { log } = renderServer(PATH, { permissions: grants({ write: true }) });
    await screen.findByText(SENDS);
    expect(screen.getByText(/Only an administrator can change these settings/)).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Also push corrections to the device NodeDB' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Run now' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Run analysis now' }));
    await waitFor(() => expect(log.writes.filter((w) => w.path === '/api/analysis/mesh-issues/run-now')).toHaveLength(1));
  });

  it('a settings writer who is not an admin sees position estimation view only, and none of the admin services', async () => {
    const { log } = renderServer(MAP_DATA, { permissions: grants({ write: true }) });
    expect(await screen.findByLabelText('Calculation frequency')).toBeDisabled();
    expect(screen.getByText(/Only an administrator can change these settings/)).toBeInTheDocument();
    const recalc = screen.getByRole('button', { name: 'Recalculate now' });
    expect(recalc).toBeDisabled();
    expect(recalc).toHaveAttribute('title', 'Only an administrator can run this job. It works on every source.');
    expect(screen.queryByRole('group', { name: 'Elevation / Terrain' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Flight matching (ADS-B)' })).toBeNull();
    expect(log.writes).toHaveLength(0);
  });

  it('a writer can change exactly the keys today\'s server saves for a non-admin (held to the server\'s key lists)', async () => {
    const permissions = grants({ write: true });
    const others = await renderPages(
      [
        [MAP_DATA, () => screen.findByLabelText('Calculation frequency')],
        ['/server/storage', () => screen.findByLabelText('RF reception retention (days)')],
      ],
      { permissions },
    );
    const { log } = renderServer(PATH, { permissions });
    await screen.findByText(SENDS);
    await screen.findByLabelText('Airtime TX ceiling (%)');
    const savedForWriter = (key: string) => !GLOBAL_ONLY_SETTINGS_KEYS.has(key) && !ADMIN_ONLY_SETTINGS_KEYS.has(key) && !isSecretSettingKey(key);
    const rows = [document, others].flatMap((root) => Array.from(root.querySelectorAll('[data-setting-id^="background-jobs."]')));
    expect(rows.length).toBeGreaterThan(25);
    const editable: string[] = [];
    for (const row of rows) {
      const key = row.getAttribute('data-setting-id')!.slice('background-jobs.'.length);
      expect((VALID_SETTINGS_KEYS as readonly string[]).includes(key)).toBe(true);
      const controls = Array.from(row.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement>('input, select, [role="radio"]'));
      expect(controls.length).toBeGreaterThan(0);
      for (const c of controls) expect(c.disabled).toBe(!savedForWriter(key));
      if (savedForWriter(key)) editable.push(key);
    }
    // The rule mutes are one more key the page writes.
    expect(savedForWriter('mesh_issues_disabled_rules')).toBe(false);
    expect(screen.getByRole('checkbox', { name: /^A1 / })).toBeDisabled();
    expect(editable).toEqual(['mesh_issues_router_cluster_max_link_km']);
    const km = screen.getByLabelText('Router cluster max link (km)');
    fireEvent.change(km, { target: { value: '40' } });
    fireEvent.blur(km);
    await waitFor(() => expect(settingsWrites(log)).toContainEqual({ mesh_issues_router_cluster_max_link_km: '40' }));
  });

  it('phone shows solar on the page itself, with the 13-10 fields', async () => {
    renderServer(MAP_DATA, { phone: true });
    // On phone a select is a button that opens a sheet; it shows the stored choice.
    expect(await screen.findByLabelText(/^Grid cell size/)).toHaveTextContent('0.1° (about 11 km)');
    expect(screen.getByRole('button', { name: 'Refresh Now' })).toBeInTheDocument();
  });

  it.each([PATH, MAP_DATA, '/server/storage'])('settings viewers without write cannot open %s', async (route) => {
    renderServer(route, { permissions: grants({ read: true }) });
    expect(await screen.findByText("You don't have permission to do this")).toBeInTheDocument();
  });
});
