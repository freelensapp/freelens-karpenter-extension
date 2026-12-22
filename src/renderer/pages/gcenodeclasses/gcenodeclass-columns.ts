// The columns of `kubectl get gcenodeclasses -o wide`, from the `additionalPrinterColumns` of
// karpenter.k8s.gcp_gcenodeclasses.yaml of karpenter-gcp/karpenter-provider-gcp v0.9.0: the value of each `jsonPath`
// as `kubectl` prints it, and the value it sorts by. The CRD has no `-o wide` column.

import { GCENodeClass } from "../../api/gcenodeclass/gcenodeclass-v1alpha1";
import { conditionStatus, conditionStatusOrder } from "../../utils/printer-columns";

export interface GCENodeClassColumnValues {
  /** Ready: `.status.conditions[?(@.type=="Ready")].status`. */
  ready: string | undefined;
}

/** The cells of a GCENodeClass's row, Name and Age aside. */
export function gceNodeClassColumnValues(nodeClass: GCENodeClass): GCENodeClassColumnValues {
  return {
    ready: conditionStatus(nodeClass.status?.conditions, "Ready"),
  };
}

/**
 * What each column sorts by: the status of Ready in the order of the other pages, `True`, `False`, `Unknown`, then
 * none.
 */
export const gceNodeClassSortValues: Record<
  keyof GCENodeClassColumnValues,
  (nodeClass: GCENodeClass) => string | number
> = {
  ready: (nodeClass) => conditionStatusOrder(gceNodeClassColumnValues(nodeClass).ready),
};

/** The fields of an image selector term that name an image family, also of one made of `spec.imageFamily`. */
type ImageTerm = { alias?: string; family?: string; osVersion?: string; channel?: string; version?: string };

/**
 * Image Family, which the CRD has no printer column for: the family of each image selector term with its version,
 * `family=version`, its channel without one, `latest` without either; an alias term, `Family@version`, is the same
 * pair. The family Ubuntu has the release of its `osVersion` as written, `Ubuntu 24.04=latest`. A term without a
 * family, which selects an image by id, has none. A node class without terms, which the CRD of v0.7.0 rejects, with
 * `spec.imageFamily` alone has that family at `latest`.
 */
export function gceNodeClassImageTerms(nodeClass: GCENodeClass): string[] {
  const spec = nodeClass.spec;
  const terms: ImageTerm[] = spec?.imageSelectorTerms?.length
    ? spec.imageSelectorTerms
    : spec?.imageFamily
      ? [{ family: spec.imageFamily }]
      : [];
  return terms.flatMap((term) => {
    const [aliasFamily, aliasVersion] = term.alias?.split("@") ?? [];
    const family = term.family ?? aliasFamily;
    const release = term.osVersion ? ` ${term.osVersion}` : "";
    return family ? [`${family}${release}=${term.version || term.channel || aliasVersion || "latest"}`] : [];
  });
}

/**
 * Disks, which the CRD has no printer column for: each disk of `spec.disks` as one short text, the boot disk said so,
 * then its size and its category, `boot 100 GiB pd-balanced`; the details have the rest of each disk.
 */
export function gceNodeClassDiskLabels(nodeClass: GCENodeClass): string[] {
  return (nodeClass.spec?.disks ?? []).map(
    (disk) =>
      [disk.boot ? "boot" : undefined, disk.sizeGiB ? `${disk.sizeGiB} GiB` : undefined, disk.category]
        .filter(Boolean)
        .join(" ") || "disk",
  );
}

/**
 * Subnet, which the CRD has no printer column for: the pod ranges the node class names, as the provider takes them,
 * `spec.subnetRangeNames`, else `spec.subnetRangeName` (`GCENodeClass.getSubnetRangeNames`); none for the cluster's
 * own pod ranges.
 */
export function gceNodeClassSubnets(nodeClass: GCENodeClass): string[] {
  return GCENodeClass.getSubnetRangeNames(nodeClass);
}
