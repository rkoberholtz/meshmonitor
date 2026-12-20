/**
 * @vitest-environment jsdom
 *
 * Boards 13-07 (desktop) and 13-24 (phone), Task 6.4: Server › Backup &
 * maintenance, admins only (#6647); each action keeps today's confirm and
 * words.
 */
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { MAINTENANCE_STATUS } from '../../__fixtures__/server';
import { expectBoard } from '../../test/boardChecks';
import { grants, renderPages, renderServer } from './serverHarness';

const PATH = '/server/backup';
const STORAGE = '/server/storage';
const urls = () => vi.mocked(fetch).mock.calls.map(([u]) => String(u));

describe('13-07 / 13-24 backup & maintenance', () => {
  it.each([
    ['13-07-backup-maintenance', false],
    ['13-24-backup-maintenance', true],
  ])('%s shows the board', async (board, phone) => {
    const all = await renderPages(
      [
        [PATH, async () => { await screen.findAllByTestId('system-backup'); await screen.findByRole('button', { name: /Restart Container/ }); }],
        [STORAGE, async () => { await screen.findByLabelText('Message Retention'); await screen.findByRole('button', { name: /Run Maintenance Now/ }); }],
      ],
      { phone },
    );
    expectBoard(board, all);
  });

  it('Storage & cleanup holds every "how long to keep" setting, on phone too', async () => {
    renderServer(STORAGE, { phone: true });
    await screen.findByLabelText('Message Retention');
    const keep = within(screen.getByRole('group', { name: 'How long to keep data' }));
    const ids = Array.from(screen.getByRole('group', { name: 'How long to keep data' }).querySelectorAll('[data-setting-id]'), (el) => el.getAttribute('data-setting-id'));
    expect(ids).toEqual([
      'background-jobs.telemetryRetentionDays', 'background-jobs.coverage_retention_days', 'backup.messageRetentionDays', 'backup.tracerouteRetentionDays',
      'backup.routeSegmentRetentionDays', 'backup.neighborInfoRetentionDays', 'backup.auditLogRetentionDays', 'backup.meshcoreCliHistoryRetentionDays',
    ]);
    expect(keep.queryByText(/Automatic maintenance is off/)).toBeNull();
  });

  it('with automatic maintenance off the periods stay (Run now uses them) and say so', async () => {
    renderServer(STORAGE, { fixtures: { 'GET /api/maintenance/status': () => ({ ...MAINTENANCE_STATUS, enabled: false }) } });
    const messages = await screen.findByLabelText('Message Retention');
    expect(await screen.findByText(/Automatic maintenance is off/)).toBeInTheDocument();
    expect(messages).toBeEnabled();
  });

  it('Create writes once and reads the list again', async () => {
    const { log } = renderServer(PATH);
    await screen.findAllByTestId('system-backup');
    const before = log.reads.filter((r) => r === '/api/system/backup/list').length;
    fireEvent.click(screen.getByRole('button', { name: /Create Backup Now/ }));
    await waitFor(() => expect(log.writes).toContainEqual({ method: 'POST', path: '/api/system/backup', body: undefined }));
    await waitFor(() => expect(log.reads.filter((r) => r === '/api/system/backup/list').length).toBe(before + 1));
  });

  it('deleting a backup asks with today\'s words and sends today\'s request', async () => {
    const { log } = renderServer(PATH);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete meshmonitor-2026-11-16-030000' }));
    const sheet = await screen.findByRole('dialog', { name: 'Delete' });
    expect(within(sheet).getByText('Are you sure you want to delete the system backup "meshmonitor-2026-11-16-030000"?')).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(log.writes).toContainEqual({ method: 'DELETE', path: '/api/system/backup/delete/meshmonitor-2026-11-16-030000', body: undefined }));
  });

  it('the backup schedule saves as you go through today\'s one request', async () => {
    const { log } = renderServer(PATH);
    const keep = await screen.findByLabelText('Maximum Backups to Keep');
    fireEvent.change(keep, { target: { value: '14' } });
    fireEvent.blur(keep);
    await waitFor(() =>
      expect(log.writes).toContainEqual({ method: 'POST', path: '/api/system/backup/settings', body: { enabled: true, maxBackups: 14, backupTime: '03:00' } }),
    );
  });

  // F.2 C-M3: each schedule write carries the earlier edits, one at a time, so a quick second edit cannot undo the first.
  it('a second schedule edit made while the first is in flight keeps the first', async () => {
    const { log } = renderServer(PATH);
    const time = await screen.findByLabelText('Backup Time (24-hour format)');
    const keep = await screen.findByLabelText('Maximum Backups to Keep');
    const fetchMock = vi.mocked(fetch);
    const real = fetchMock.getMockImplementation()!;
    let release!: () => void;
    let held = false;
    fetchMock.mockImplementation((input, init) => {
      if (!held && init?.method === 'POST' && String(input).endsWith('/api/system/backup/settings')) {
        held = true;
        return new Promise((resolve) => (release = () => resolve(real(input, init))));
      }
      return real(input, init);
    });
    fireEvent.change(time, { target: { value: '04:00' } });
    await waitFor(() => expect(held).toBe(true));
    fireEvent.change(keep, { target: { value: '14' } });
    fireEvent.blur(keep);
    await new Promise((r) => setTimeout(r, 50));
    release();
    await waitFor(() => expect(log.writes.filter((w) => w.path === '/api/system/backup/settings')).toHaveLength(2));
    const last = log.writes.filter((w) => w.path === '/api/system/backup/settings').pop()!;
    expect(last.body).toEqual({ enabled: true, maxBackups: 14, backupTime: '04:00' });
  });

  it('retention saves on blur as today\'s key, and Run now runs once with no confirm (today has none)', async () => {
    const { log } = renderServer('/server/storage');
    const messages = await screen.findByLabelText('Message Retention');
    expect(messages).toHaveValue(90);
    fireEvent.change(messages, { target: { value: '60' } });
    fireEvent.blur(messages);
    await waitFor(() => expect(log.writes).toContainEqual({ method: 'POST', path: '/api/settings', body: { messageRetentionDays: '60' } }));
    fireEvent.click(screen.getByRole('button', { name: /Run Maintenance Now/ }));
    await waitFor(() => expect(log.writes.filter((w) => w.path === '/api/maintenance/run')).toHaveLength(1));
  });

  it('Restart asks with today\'s words, Enter does not confirm, and one request goes out', async () => {
    const { log } = renderServer(PATH);
    fireEvent.click(await screen.findByRole('button', { name: /Restart Container/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Are you sure you want to restart MeshMonitor?' });
    expect(within(sheet).getByText('The container will restart automatically and be unavailable for approximately 10-30 seconds.')).toBeInTheDocument();
    fireEvent.submit(sheet.querySelector('form') ?? sheet);
    await new Promise((r) => setTimeout(r, 20));
    expect(log.writes.filter((w) => w.path === '/api/system/restart')).toHaveLength(0);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Restart Container' }));
    await waitFor(() => expect(log.writes.filter((w) => w.path === '/api/system/restart')).toHaveLength(1));
    expect(await screen.findByText('MeshMonitor is restarting…')).toBeInTheDocument();
  });

  it('outside Docker the action is today\'s Shut down', async () => {
    renderServer(PATH, { fixtures: { 'GET /api/system/status': () => ({ isDocker: false }) } });
    expect(await screen.findByText('Shutdown MeshMonitor')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Shutdown/ }));
    expect(await screen.findByRole('dialog', { name: 'Are you sure you want to shut down MeshMonitor?' })).toBeInTheDocument();
  });

  // #6647: every route behind the page is admin-only, as today's Backup and Maintenance sections.
  it.each([
    ['a settings viewer', { read: true }],
    ['a settings writer', { write: true }],
  ])('%s gets today\'s no-permission state and reads nothing', async (_who, grant) => {
    renderServer(PATH, { permissions: grants(grant) });
    expect(await screen.findByText("You don't have permission to do this")).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 30));
    expect(urls().some((u) => /\/api\/(system|maintenance)\//.test(u))).toBe(false);
  });

  it('a settings writer sees what telemetry and receptions are kept for, view only, and no maintenance', async () => {
    renderServer(STORAGE, { permissions: grants({ write: true }) });
    expect(await screen.findByLabelText('RF reception retention (days)')).toBeDisabled();
    expect(screen.getByLabelText('Telemetry retention (days)')).toBeDisabled();
    expect(screen.queryByLabelText('Message Retention')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Database Maintenance' })).toBeNull();
    await new Promise((r) => setTimeout(r, 30));
    expect(urls().some((u) => u.includes('/api/maintenance/'))).toBe(false);
  });

  it.each([
    [PATH, ['/api/system/backup/list', '/api/system/backup/settings']],
    [STORAGE, ['/api/maintenance/status', '/api/maintenance/size']],
  ])('%s reads once on open: no poll', async (route, paths) => {
    const { log } = renderServer(route);
    await waitFor(() => expect(paths.every((p) => log.reads.includes(p))).toBe(true));
    await new Promise((r) => setTimeout(r, 100));
    for (const path of paths) expect(log.reads.filter((r) => r === path)).toHaveLength(1);
  });
});
