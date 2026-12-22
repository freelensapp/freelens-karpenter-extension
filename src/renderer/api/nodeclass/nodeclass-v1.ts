import { Renderer } from "@freelensapp/extensions";

import type { KarpenterKubeObjectCRD } from "../types";
import type { NodeClassSpec, NodeClassStatus } from "./nodeclass-v1-types";

/** The node class of EKS Auto Mode, where AWS runs Karpenter outside the cluster. */
export class NodeClass extends Renderer.K8sApi.LensExtensionKubeObject<
  Renderer.K8sApi.ClusterScopedMetadata,
  NodeClassStatus,
  NodeClassSpec
> {
  declare kind: "NodeClass";
  declare apiVersion: "eks.amazonaws.com/v1";

  static readonly kind = "NodeClass";
  static readonly namespaced = false;
  static readonly apiBase = "/apis/eks.amazonaws.com/v1/nodeclasses";

  static readonly crd: KarpenterKubeObjectCRD = {
    apiVersions: ["eks.amazonaws.com/v1"],
    plural: "nodeclasses",
    singular: "nodeclass",
    title: "EKS Node Classes",
  };
}

export class NodeClassApi extends Renderer.K8sApi.KubeApi<NodeClass> {}
export class NodeClassStore extends Renderer.K8sApi.KubeObjectStore<NodeClass, NodeClassApi> {}
