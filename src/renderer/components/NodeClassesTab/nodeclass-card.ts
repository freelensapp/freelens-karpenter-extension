/**
 * What the cards of the Node Classes tab show, as pure functions of the objects.
 */

import { GCENodeClass } from "../../api/gcenodeclass/gcenodeclass-v1alpha1";
import { NodePool } from "../../api/nodepool/nodepool-v1";
import { NODE_CLASS_KIND, type NodeClassProvider } from "../../data/nodeclass";
import { formatMemory, formatQuantity } from "../../utils/kube-helpers";

import type { EC2NodeClass } from "../../api/ec2nodeclass/ec2nodeclass-v1";
import type { NodeClass as EKSNodeClass } from "../../api/nodeclass/nodeclass-v1";
import type { AKSNodeClass } from "../../data/stores";
import type { Node } from "../../utils/kube-helpers";

export type NodeClass = EC2NodeClass | EKSNodeClass | AKSNodeClass | GCENodeClass;

export function nodeClassProvider(nodeClass: NodeClass): Exclude<NodeClassProvider, "unknown"> {
  switch (nodeClass.kind) {
    case "NodeClass":
      return "eks";
    case "AKSNodeClass":
      return "azure";
    case "GCENodeClass":
      return "gcp";
    default:
      return "aws";
  }
}

const SUPPORTED_KINDS = [
  NODE_CLASS_KIND.aws,
  `${NODE_CLASS_KIND.eks} of EKS Auto Mode`,
  NODE_CLASS_KIND.azure,
  NODE_CLASS_KIND.gcp,
];

/**
 * What the tab shows when it has no card: the node class kinds the cluster serves, so that it names only those of
 * the cloud the cluster runs on, or every kind the extension reads when the cluster serves none of them.
 */
export function nodeClassesEmptyMessage(
  servedProviders: Exclude<NodeClassProvider, "unknown">[],
  hasNodeClasses: boolean,
): string {
  if (hasNodeClasses) return "No results for this filter";
  if (servedProviders.length === 0) {
    return `No node class of a supported provider is installed (${SUPPORTED_KINDS.join(", ")})`;
  }
  return `No ${servedProviders.map((provider) => NODE_CLASS_KIND[provider]).join(" or ")} found`;
}

export interface MetaItem {
  label: string;
  value: string | number;
}

const hasSettings = (settings: object | undefined) => !!settings && Object.keys(settings).length > 0;

/** The summary of the node class's spec shown in the card's header. */
export function nodeClassMetaItems(nodeClass: NodeClass): MetaItem[] {
  const items: MetaItem[] = [];
  const add = (label: string, value: string | number | undefined) => {
    if (value !== undefined && value !== "" && value !== 0) items.push({ label, value });
  };

  if (nodeClass.kind === "EC2NodeClass") {
    const spec = nodeClass.spec;
    add("Image Family", spec?.amiFamily);
    if (spec?.instanceProfile) add("Instance Profile", spec.instanceProfile);
    else add("Role", spec?.role);
    add("AMI Selectors", spec?.amiSelectorTerms?.length);
    add("Subnets", spec?.subnetSelectorTerms?.length);
    add("Security Groups", spec?.securityGroupSelectorTerms?.length);
    // `spec.kubelet` of karpenter.k8s.aws/v1.
    if (hasSettings(spec?.kubelet)) add("Kubelet Config", "✓");
  } else if (nodeClass.kind === "NodeClass") {
    const spec = nodeClass.spec;
    if (spec?.instanceProfile) add("Instance Profile", spec.instanceProfile);
    else add("Role", spec?.role);
    add("Subnets", spec?.subnetSelectorTerms?.length);
    add("Security Groups", spec?.securityGroupSelectorTerms?.length);
    add("Pod Subnets", spec?.podSubnetSelectorTerms?.length);
    add("Pod Security Groups", spec?.podSecurityGroupSelectorTerms?.length);
    add("Ephemeral Storage", spec?.ephemeralStorage?.size);
    // `spec.advancedCompute.kubelet` of eks.amazonaws.com/v1.
    if (hasSettings(spec?.advancedCompute?.kubelet)) add("Kubelet Config", "✓");
  } else if (nodeClass.kind === "GCENodeClass") {
    const spec = nodeClass.spec;
    add("Image Family", GCENodeClass.getImageFamily(nodeClass));
    add("Service Account", spec?.serviceAccount);
    add("Image Selectors", spec?.imageSelectorTerms?.length);
    add("Disks", spec?.disks?.length);
    add("Network Tags", spec?.networkTags?.length);
    // `spec.subnetRangeNames`, else the deprecated `spec.subnetRangeName`, as the provider takes them.
    const subnetRanges = GCENodeClass.getSubnetRangeNames(nodeClass);
    add(subnetRanges.length > 1 ? "Subnet Ranges" : "Subnet Range", subnetRanges.join(", "));
    // `spec.kubeletConfiguration` of karpenter.k8s.gcp/v1alpha1.
    if (hasSettings(spec?.kubeletConfiguration)) add("Kubelet Config", "✓");
  } else {
    const spec = nodeClass.spec;
    add("Image Family", spec?.imageFamily);
    if (spec?.osDiskSizeGB != null) add("OS Disk", `${spec.osDiskSizeGB} GB`);
    // `spec.kubelet` of karpenter.azure.com, in v1beta1 and v1alpha2.
    if (hasSettings(spec?.kubelet)) add("Kubelet Config", "✓");
  }
  return items;
}

/** The API group of a node class, from its `apiVersion`. */
function apiGroup(nodeClass: NodeClass): string {
  return nodeClass.apiVersion?.split("/")[0] ?? "";
}

/**
 * The NodePools whose `nodeClassRef` names this node class, by group, kind and name.
 * A reference without a group, which `karpenter.sh/v1` does not allow, matches by kind and name.
 */
export function nodePoolsOfNodeClass(nodeClass: NodeClass, nodePools: NodePool[]): NodePool[] {
  const name = nodeClass.metadata?.name;
  const group = apiGroup(nodeClass);
  return nodePools.filter((nodePool) => {
    const ref = NodePool.getTemplateSpec(nodePool)?.nodeClassRef;
    return !!ref && ref.name === name && ref.kind === nodeClass.kind && (!ref.group || ref.group === group);
  });
}

/** The number of nodes of each NodePool, by the `karpenter.sh/nodepool` label. */
export function countNodesByPool(nodes: Node[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const node of nodes) {
    const pool = node.metadata?.labels?.["karpenter.sh/nodepool"];
    if (pool) counts[pool] = (counts[pool] ?? 0) + 1;
  }
  return counts;
}

export interface NodePoolRowValues {
  cpuUsed: string;
  memoryUsed: string;
  limitCpu: string;
  limitMemory: string;
  consolidation: string;
  expireAfter: string;
}

/** The cells of a NodePool's row in a node class card. */
export function nodePoolRowValues(nodePool: NodePool): NodePoolRowValues {
  const resources = nodePool.status?.resources;
  const memoryUsed = resources?.memory;
  return {
    cpuUsed: formatQuantity(resources?.cpu),
    // Binary units, as the other tabs show memory.
    memoryUsed: formatMemory(memoryUsed),
    // A limit can be a number, written without quotes.
    limitCpu: formatQuantity(nodePool.spec?.limits?.cpu),
    limitMemory: formatQuantity(nodePool.spec?.limits?.memory),
    consolidation: nodePool.spec?.disruption?.consolidationPolicy ?? "—",
    // `spec.template.spec.expireAfter` of karpenter.sh/v1.
    expireAfter: NodePool.getTemplateSpec(nodePool)?.expireAfter ?? "—",
  };
}
