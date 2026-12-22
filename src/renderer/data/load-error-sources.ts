import { NodeClaim } from "../api/nodeclaim/nodeclaim-v1";
import { NodeOverlay } from "../api/nodeoverlay/nodeoverlay-v1alpha1";
import { NodePool } from "../api/nodepool/nodepool-v1";
import {
  getKarpenterEventStore,
  getNamespaceStore,
  getNodeClaimStore,
  getNodeOverlayStore,
  getNodePoolStore,
  getNodeStore,
  getPodStore,
} from "./stores";

import type { LoadErrorsSource } from "../utils/load-errors";

// The stores the views read, as `LoadErrors` takes them. Called while an `observer` renders, as the getters are.

export const nodePoolSource = (): LoadErrorsSource => ({ kind: NodePool.crd.title, store: getNodePoolStore() });
export const nodeClaimSource = (): LoadErrorsSource => ({ kind: NodeClaim.crd.title, store: getNodeClaimStore() });
export const nodeOverlaySource = (): LoadErrorsSource => ({
  kind: NodeOverlay.crd.title,
  store: getNodeOverlayStore(),
});
export const nodeSource = (): LoadErrorsSource => ({ kind: "Nodes", store: getNodeStore() });
export const eventSource = (): LoadErrorsSource => ({ kind: "Events", store: getKarpenterEventStore() });

/** What the pod counts of the nodes are from: the pods, and the namespaces they are loaded for. */
export const podCountSources = (): LoadErrorsSource[] => [
  { kind: "Pods", store: getPodStore(), effect: "The pod counts leave them out." },
  { kind: "Namespaces", store: getNamespaceStore(), effect: "The pod counts may leave out some of them." },
];
