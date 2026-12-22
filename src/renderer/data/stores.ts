import { Renderer } from "@freelensapp/extensions";
import { AKSNodeClass as AKSNodeClassV1alpha2 } from "../api/aksnodeclass/aksnodeclass-v1alpha2";
import { AKSNodeClass as AKSNodeClassV1beta1 } from "../api/aksnodeclass/aksnodeclass-v1beta1";
import { EC2NodeClass } from "../api/ec2nodeclass/ec2nodeclass-v1";
import { GCECustomMachineType } from "../api/gcecustommachinetype/gcecustommachinetype-v1alpha1";
import { GCENodeClass } from "../api/gcenodeclass/gcenodeclass-v1alpha1";
import { NodeClaim } from "../api/nodeclaim/nodeclaim-v1";
import { NodeClass as EKSNodeClass } from "../api/nodeclass/nodeclass-v1";
import { NodeOverlay } from "../api/nodeoverlay/nodeoverlay-v1alpha1";
import { NodePool } from "../api/nodepool/nodepool-v1";

// Where the dashboard's data comes from. A model's store exists only while the cluster serves its API: the host
// registers the APIs of the CRDs after the cluster frame has loaded them, and its registry is observable, so a
// component that calls these functions while it renders is an `observer` and follows the CRDs as they come and go.

/**
 * The first store whose API the cluster serves, trying the classes of a kind newest API version first, or
 * `undefined` when it serves none. A model's `getStore()` throws when its API is not registered. Only one version
 * of a kind is used, so no object is counted twice.
 */
export function getServedStore<S>(...getStores: (() => S)[]): S | undefined {
  for (const getStore of getStores) {
    try {
      return getStore();
    } catch {
      // not served, try the next version
    }
  }
  return undefined;
}

export type AKSNodeClass = AKSNodeClassV1beta1 | AKSNodeClassV1alpha2;

export const getNodePoolStore = () => getServedStore(() => NodePool.getStore<NodePool>());
export const getNodeClaimStore = () => getServedStore(() => NodeClaim.getStore<NodeClaim>());
export const getNodeOverlayStore = () => getServedStore(() => NodeOverlay.getStore<NodeOverlay>());
export const getEC2NodeClassStore = () => getServedStore(() => EC2NodeClass.getStore<EC2NodeClass>());
export const getEKSNodeClassStore = () => getServedStore(() => EKSNodeClass.getStore<EKSNodeClass>());
export const getAKSNodeClassStore = () =>
  getServedStore<
    Renderer.K8sApi.KubeObjectStore<AKSNodeClassV1beta1> | Renderer.K8sApi.KubeObjectStore<AKSNodeClassV1alpha2>
  >(
    () => AKSNodeClassV1beta1.getStore<AKSNodeClassV1beta1>(),
    () => AKSNodeClassV1alpha2.getStore<AKSNodeClassV1alpha2>(),
  );
export const getGCENodeClassStore = () => getServedStore(() => GCENodeClass.getStore<GCENodeClass>());
export const getGCECustomMachineTypeStore = () =>
  getServedStore(() => GCECustomMachineType.getStore<GCECustomMachineType>());

/** The host's stores of the built-in kinds the dashboard reads. */
export const getNodeStore = () => Renderer.K8sApi.nodesStore;
export const getPodStore = () => Renderer.K8sApi.podsStore;
export const getNamespaceStore = () => Renderer.K8sApi.namespaceStore;
export const getCrdStore = () => Renderer.K8sApi.crdStore;

/**
 * The namespaces whose events the dashboard reads. Karpenter writes the events of its cluster-scoped objects
 * (NodePools, NodeClaims, nodes) to `default`; the other two are where it is commonly installed.
 */
export const karpenterEventNamespaces = ["default", "karpenter", "karpenter-system"];

type KubeEvent = Renderer.K8sApi.KubeEvent;

type KubeEventApi = Renderer.K8sApi.KubeEventApi;

export class KarpenterEventStore extends Renderer.K8sApi.KubeObjectStore<KubeEvent, KubeEventApi> {}

let karpenterEventStore: KarpenterEventStore | undefined;

/**
 * A store of the extension for the events of the namespaces above: loading it leaves the host's own event store,
 * and what its Events page has loaded, as they are. One per cluster frame, as the module is. It is built over the
 * host's `Renderer.K8sApi.eventApi`.
 */
export function getKarpenterEventStore(): KarpenterEventStore {
  karpenterEventStore ??= new KarpenterEventStore(Renderer.K8sApi.eventApi);
  return karpenterEventStore;
}
