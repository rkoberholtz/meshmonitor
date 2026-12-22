import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import messageRoutes from './messageRoutes.js';
import { createRouteTestApp, type RouteTestHarness } from '../test-helpers/routeTestApp.js';

const LOCAL_A = { nodeNum: 0x0a000001, nodeId: '!0a000001' };
const LOCAL_B = { nodeNum: 0x0b000001, nodeId: '!0b000001' };
const PEER_A = { nodeNum: 0x0a000002, nodeId: '!0a000002' };
const PEER_B = { nodeNum: 0x0b000002, nodeId: '!0b000002' };

const nodesBySource: Record<string, Array<{ nodeNum: number; user: { id: string }; channel: number }>> = {};
const localBySource: Record<string, { nodeNum: number; nodeId: string } | null> = {};

vi.mock('../sourceManagerRegistry.js', () => ({
  sourceManagerRegistry: {
    getManager: vi.fn((sourceId: string) => {
      if (!(sourceId in localBySource)) return null;
      return {
        sourceId,
        sourceType: 'meshtastic_tcp',
        getLocalNodeInfo: () => localBySource[sourceId],
        getAllNodesAsync: async (sid?: string) => nodesBySource[sid ?? sourceId] ?? [],
      };
    }),
    getAllManagers: vi.fn(() => []),
    startManager: vi.fn(),
    stopManager: vi.fn(),
  },
}));

vi.mock('../meshtasticManager.js', () => ({
  MeshtasticManager: vi.fn(),
  fallbackManager: {
    getLocalNodeInfo: () => null,
    getAllNodesAsync: async () => [],
  },
}));

const BROADCAST = { nodeNum: 0xffffffff, nodeId: '!ffffffff' };

const basePrefs = {
  enableWebPush: true,
  enableApprise: false,
  enabledChannels: [],
  enableDirectMessages: true,
  notifyOnEmoji: true,
  notifyOnMqtt: true,
  notifyOnNewNode: true,
  notifyOnTraceroute: true,
  notifyOnInactiveNode: false,
  notifyOnLowBattery: false,
  lowBatteryThreshold: 20,
  lowBatteryVoltageThreshold: 3300,
  notifyOnServerEvents: false,
  notifyOnWaypoint: false,
  notifyOnMention: false,
  notifyOnAutoTrace: false,
  waypointRadiusKm: 10,
  waypointCenterLat: null,
  waypointCenterLon: null,
  prefixWithNodeName: false,
  monitoredNodes: [],
  whitelist: [],
  blacklist: [],
  appriseUrls: [],
  mutedChannels: [] as Array<{ channelId: number; muteUntil: number | null }>,
  mutedDMs: [] as Array<{ nodeUuid: string; muteUntil: number | null }>,
};

/**
 * `GET /unread-by-source?includeChannels=true`: each source's unread CHANNEL
 * messages, besides its DMs, so the Workspace can mark a device that is not
 * open when any of its channels has something new. Every gate is the one
 * `/unread-counts?sourceId=` applies to that source (`unreadCountsFor`): the
 * channel grants on THAT source, that source's mutes, and MQTT left out for
 * the sources the caller names in `excludeMqtt`.
 */
describe('/unread-by-source — channel counts', () => {
  let harness: RouteTestHarness;

  const seedMessage = async (
    sourceId: string,
    from: { nodeNum: number; nodeId: string },
    to: { nodeNum: number; nodeId: string },
    channel: number,
    packetId: number,
    viaMqtt = false,
  ) => {
    await harness.db.messages.insertMessage(
      {
        id: `${sourceId}_${from.nodeNum}_${packetId}`,
        fromNodeNum: from.nodeNum,
        toNodeNum: to.nodeNum,
        fromNodeId: from.nodeId,
        toNodeId: to.nodeId,
        text: 'hello',
        channel,
        portnum: 1,
        viaMqtt,
        timestamp: Date.now(),
        createdAt: Date.now(),
      } as never,
      sourceId,
    );
  };

  const seedNode = async (sourceId: string, n: { nodeNum: number; nodeId: string }) => {
    await harness.db.nodes.upsertNode(
      { nodeNum: n.nodeNum, nodeId: n.nodeId, channel: 0, lastHeard: Date.now() } as never,
      sourceId,
    );
  };

  const savePrefs = (userId: number, sourceId: string, patch: Partial<typeof basePrefs>) =>
    harness.db.notifications.saveUserPreferences(userId, { ...basePrefs, ...patch } as never, sourceId);

  beforeEach(async () => {
    harness = await createRouteTestApp({ mount: (app) => app.use('/', messageRoutes) });
    localBySource[harness.sourceA] = LOCAL_A;
    localBySource[harness.sourceB] = LOCAL_B;
    nodesBySource[harness.sourceA] = [{ nodeNum: PEER_A.nodeNum, user: { id: PEER_A.nodeId }, channel: 0 }];
    nodesBySource[harness.sourceB] = [{ nodeNum: PEER_B.nodeNum, user: { id: PEER_B.nodeId }, channel: 0 }];
    for (const n of [LOCAL_A, PEER_A]) await seedNode(harness.sourceA, n);
    for (const n of [LOCAL_B, PEER_B]) await seedNode(harness.sourceB, n);
    // A: two on channel 0, one on channel 2. B: one on channel 0. No DMs.
    await seedMessage(harness.sourceA, PEER_A, BROADCAST, 0, 1001);
    await seedMessage(harness.sourceA, PEER_A, BROADCAST, 0, 1002);
    await seedMessage(harness.sourceA, PEER_A, BROADCAST, 2, 1003);
    await seedMessage(harness.sourceB, PEER_B, BROADCAST, 0, 2001);
  });

  afterEach(async () => {
    await harness.cleanup();
    for (const k of Object.keys(localBySource)) delete localBySource[k];
    for (const k of Object.keys(nodesBySource)) delete nodesBySource[k];
    vi.clearAllMocks();
  });

  it('counts each source\'s unread channel messages for an admin', async () => {
    const agent = await harness.loginAs(harness.admin);
    const res = await agent.get('/unread-by-source?includeChannels=true');
    expect(res.status).toBe(200);
    expect(res.body.sources[harness.sourceA]).toEqual({ directMessages: 0, channels: 3 });
    expect(res.body.sources[harness.sourceB]).toEqual({ directMessages: 0, channels: 1 });
  });

  it('leaves channel counts out unless asked, as before', async () => {
    const agent = await harness.loginAs(harness.admin);
    const res = await agent.get('/unread-by-source');
    expect(res.status).toBe(200);
    expect(res.body.sources).toEqual({});
  });

  it('counts only the channels the caller may read, on the source they may read them on', async () => {
    // channel_0 on A only: A's channel 0 counts, its channel 2 does not, and B is not reported.
    await harness.grant(harness.limited.id, 'channel_0', 'read', harness.sourceA);
    await harness.grant(harness.limited.id, 'channel_0', 'viewOnMap', harness.sourceB);
    const agent = await harness.loginAs(harness.limited);
    const res = await agent.get('/unread-by-source?includeChannels=true');
    expect(res.status).toBe(200);
    expect(res.body.sources[harness.sourceA]?.channels).toBe(2);
    expect(res.body.sources[harness.sourceB]).toBeUndefined();
  });

  it('leaves out a channel muted on that source', async () => {
    await savePrefs(harness.admin.id, harness.sourceA, { mutedChannels: [{ channelId: 0, muteUntil: null }] });
    const agent = await harness.loginAs(harness.admin);
    const res = await agent.get('/unread-by-source?includeChannels=true');
    expect(res.body.sources[harness.sourceA]?.channels).toBe(1);
    expect(res.body.sources[harness.sourceB]?.channels).toBe(1);
  });

  it('leaves out MQTT messages on the sources named in excludeMqtt', async () => {
    await seedMessage(harness.sourceA, PEER_A, BROADCAST, 0, 1004, true);
    await seedMessage(harness.sourceB, PEER_B, BROADCAST, 0, 2002, true);
    const agent = await harness.loginAs(harness.admin);
    const res = await agent.get(`/unread-by-source?includeChannels=true&excludeMqtt=${harness.sourceA}`);
    expect(res.body.sources[harness.sourceA]?.channels).toBe(3);
    expect(res.body.sources[harness.sourceB]?.channels).toBe(2);
  });
});
