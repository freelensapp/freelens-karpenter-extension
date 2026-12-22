import { Renderer } from "@freelensapp/extensions";

import type { KarpenterKubeObjectCRD } from "../types";
import type { GCENodeClassSpec, GCENodeClassStatus } from "./gcenodeclass-v1alpha1-types";

export class GCENodeClass extends Renderer.K8sApi.LensExtensionKubeObject<
  Renderer.K8sApi.ClusterScopedMetadata,
  GCENodeClassStatus,
  GCENodeClassSpec
> {
  declare kind: "GCENodeClass";
  declare apiVersion: "karpenter.k8s.gcp/v1alpha1";

  static readonly kind = "GCENodeClass";
  static readonly namespaced = false;
  static readonly apiBase = "/apis/karpenter.k8s.gcp/v1alpha1/gcenodeclasses";

  static readonly crd: KarpenterKubeObjectCRD = {
    apiVersions: ["karpenter.k8s.gcp/v1alpha1"],
    plural: "gcenodeclasses",
    singular: "gcenodeclass",
    title: "GCE Node Classes",
  };

  /**
   * The image family the node class launches, as the provider resolves it (`GCENodeClass.ImageFamily()`):
   * `spec.imageFamily`, else the family of the first alias term (`ContainerOptimizedOS@latest`), else the first
   * family term, else `Custom`, for images selected by id. A family term is shown as written, with its `osVersion`
   * when it names one (`Ubuntu 24.04`, `Ubuntu default`, `Ubuntu`, or the deprecated `Ubuntu2404`), where the provider
   * folds the Ubuntu releases into `Ubuntu`.
   */
  static getImageFamily(nodeClass: GCENodeClass): string | undefined {
    const spec = nodeClass.spec;
    if (!spec) return undefined;
    if (spec.imageFamily) return spec.imageFamily;
    const terms = spec.imageSelectorTerms ?? [];
    const alias = terms.find((term) => term.alias)?.alias;
    if (alias) return alias.split("@")[0];
    const familyTerm = terms.find((term) => term.family);
    if (familyTerm) return [familyTerm.family, familyTerm.osVersion].filter(Boolean).join(" ");
    return terms.length > 0 ? "Custom" : undefined;
  }

  /**
   * The pod secondary ranges the node class names, as the provider takes them (`GCENodeClass.PodSubnetRangeNames()`):
   * `spec.subnetRangeNames`, else `spec.subnetRangeName`, which the provider deprecates, as one name. None means the
   * cluster's default and additional pod ranges.
   */
  static getSubnetRangeNames(nodeClass: GCENodeClass): string[] {
    const spec = nodeClass.spec;
    if (spec?.subnetRangeNames?.length) return [...spec.subnetRangeNames];
    return spec?.subnetRangeName ? [spec.subnetRangeName] : [];
  }
}

export class GCENodeClassApi extends Renderer.K8sApi.KubeApi<GCENodeClass> {}
export class GCENodeClassStore extends Renderer.K8sApi.KubeObjectStore<GCENodeClass, GCENodeClassApi> {}
