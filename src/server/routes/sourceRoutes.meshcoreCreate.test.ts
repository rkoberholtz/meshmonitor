/**
 * POST / for a MeshCore TCP device.
 *
 * Starting a MeshCore manager connects to the radio and syncs it (contacts,
 * channels), which can take tens of seconds. The save used to wait for all
 * of it, so a slow radio outlasted a proxy or the browser: the client saw an
 * error for a device the server had saved, and the next Save added it again.
 * The save now answers once the device is stored, and a second device on the
 * same host and port is refused, as for a Meshtastic TCP device.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import sourceRoutes from './sourceRoutes.js';
import { createRouteTestApp, type RouteTestHarness } from '../test-helpers/routeTestApp.js';

const mockSourceRegistry = vi.hoisted(() => ({
  getManager: vi.fn(),
  removeManager: vi.fn(),
  addManager: vi.fn(),
}));

vi.mock('../sourceManagerRegistry.js', async () => {
  const actual = await vi.importActual<typeof import('../sourceManagerRegistry.js')>('../sourceManagerRegistry.js');
  return { ...actual, sourceManagerRegistry: mockSourceRegistry };
});

const tcp = (host: string, port: number) => ({
  name: `MeshCore ${host}`,
  type: 'meshcore',
  config: { transport: 'tcp', tcpHost: host, tcpPort: port, deviceType: 'companion' },
});

describe('POST / — MeshCore TCP device', () => {
  let harness: RouteTestHarness;
  const created: string[] = [];

  beforeEach(async () => {
    harness = await createRouteTestApp({ mount: (app) => app.use('/', sourceRoutes) });
    mockSourceRegistry.getManager.mockReset().mockReturnValue(undefined);
    mockSourceRegistry.removeManager.mockReset().mockResolvedValue(undefined);
    // A radio that never finishes connecting.
    mockSourceRegistry.addManager.mockReset().mockReturnValue(new Promise(() => {}));
  });

  afterEach(async () => {
    for (const id of created.splice(0)) await harness.db.sources.deleteSource(id).catch(() => {});
    await harness.cleanup();
  });

  it('answers once the device is saved, without waiting for the radio to connect', async () => {
    const agent = await harness.loginAs(harness.admin);
    const res = await agent.post('/').send(tcp('10.9.0.5', 5000)).timeout(3000);
    expect(res.status).toBe(201);
    created.push(res.body.id);
    // The connect was still started.
    await vi.waitFor(() => expect(mockSourceRegistry.addManager).toHaveBeenCalledTimes(1));
  });

  it('refuses a second device on the same host and port', async () => {
    mockSourceRegistry.addManager.mockResolvedValue(undefined);
    const agent = await harness.loginAs(harness.admin);
    const first = await agent.post('/').send(tcp('10.9.0.6', 5000));
    expect(first.status).toBe(201);
    created.push(first.body.id);
    const again = await agent.post('/').send({ ...tcp('10.9.0.6', 5000), name: 'Another name' });
    expect(again.status).toBe(409);
    expect(again.body.error).toMatch(/10\.9\.0\.6:5000/);
    // Another port on the same host is another device.
    const other = await agent.post('/').send(tcp('10.9.0.6', 5001));
    expect(other.status).toBe(201);
    created.push(other.body.id);
  });
});
