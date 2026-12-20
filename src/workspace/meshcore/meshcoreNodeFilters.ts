import type { NodeFilterFeature } from '../../components/AdvancedNodeFilterPopup/AdvancedNodeFilterPopup';

/** The node filter sections that apply to MeshCore (as MeshCoreNodesView), for Nodes and the map. */
export const MESHCORE_NODE_FILTER_FEATURES: Partial<Record<NodeFilterFeature, boolean>> = {
  security: true, telemetry: false, environment: false, pki: false, remoteAdmin: false,
  mqtt: false, favoriteLocked: false, hiddenFromMap: false, powerSource: false, channels: false,
  position: true, unknown: true, ignored: true, favorites: true, hops: true, roles: true,
};
