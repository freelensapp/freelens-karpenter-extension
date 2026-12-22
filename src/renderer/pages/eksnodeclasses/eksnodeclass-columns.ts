// The columns of `kubectl get nodeclasses.eks.amazonaws.com -o wide`, from the `additionalPrinterColumns` of the CRD of
// an EKS Auto Mode cluster, integration/fixtures/eks-auto/crds/eks.amazonaws.com_nodeclasses.yaml: the value of each
// `jsonPath` as `kubectl` prints it, and the value it sorts by.

import { conditionStatus, conditionStatusOrder } from "../../utils/printer-columns";

import type { NodeClass as EKSNodeClass } from "../../api/nodeclass/nodeclass-v1";

export interface EKSNodeClassColumnValues {
  /** Ready: `.status.conditions[?(@.type=="Ready")].status`. */
  ready: string | undefined;
  /** Role: `.spec.role`. Empty for a NodeClass with an instance profile instead. */
  role: string | undefined;
}

/** The cells of a NodeClass's row, Name and Age aside. */
export function eksNodeClassColumnValues(nodeClass: EKSNodeClass): EKSNodeClassColumnValues {
  return {
    ready: conditionStatus(nodeClass.status?.conditions, "Ready"),
    role: nodeClass.spec?.role || undefined,
  };
}

/**
 * What each column sorts by: the status of Ready in the order of the other pages, `True`, `False`, `Unknown`, then
 * none, and the role by its name, a NodeClass without one first.
 */
export const eksNodeClassSortValues: Record<
  keyof EKSNodeClassColumnValues,
  (nodeClass: EKSNodeClass) => string | number
> = {
  ready: (nodeClass) => conditionStatusOrder(eksNodeClassColumnValues(nodeClass).ready),
  role: (nodeClass) => eksNodeClassColumnValues(nodeClass).role ?? "",
};
