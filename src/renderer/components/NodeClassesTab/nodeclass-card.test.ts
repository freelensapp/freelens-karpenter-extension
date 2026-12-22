import { describe, expect, it } from "vitest";
import {
  countNodesByPool,
  type NodeClass,
  nodeClassesEmptyMessage,
  nodeClassMetaItems,
  nodeClassProvider,
  nodePoolRowValues,
  nodePoolsOfNodeClass,
} from "./nodeclass-card";

import type { NodePool } from "../../api/nodepool/nodepool-v1";
import type { Node } from "../../utils/kube-helpers";

// The helpers read only the fields of the objects, as the host's objects have them.
const ec2 = (name: string, spec: Record<string, unknown> = {}) =>
  ({ apiVersion: "karpenter.k8s.aws/v1", kind: "EC2NodeClass", metadata: { name }, spec }) as unknown as NodeClass;
const eks = (name: string, spec: Record<string, unknown> = {}) =>
  ({ apiVersion: "eks.amazonaws.com/v1", kind: "NodeClass", metadata: { name }, spec }) as unknown as NodeClass;
const aks = (name: string, spec: Record<string, unknown> = {}, version = "v1beta1") =>
  ({
    apiVersion: `karpenter.azure.com/${version}`,
    kind: "AKSNodeClass",
    metadata: { name },
    spec,
  }) as unknown as NodeClass;
const gce = (name: string, spec: Record<string, unknown> = { imageSelectorTerms: [] }) =>
  ({
    apiVersion: "karpenter.k8s.gcp/v1alpha1",
    kind: "GCENodeClass",
    metadata: { name },
    spec,
  }) as unknown as NodeClass;

const pool = (
  name: string,
  nodeClassRef: { group?: string; kind: string; name: string } | undefined,
  fields: { spec?: Record<string, unknown>; template?: Record<string, unknown>; status?: Record<string, unknown> } = {},
) =>
  ({
    metadata: { name },
    spec: { ...fields.spec, template: { spec: { nodeClassRef, ...fields.template } } },
    status: fields.status,
  }) as unknown as NodePool;

const awsRef = (name: string) => ({ group: "karpenter.k8s.aws", kind: "EC2NodeClass", name });
const eksRef = (name: string) => ({ group: "eks.amazonaws.com", kind: "NodeClass", name });
const azureRef = (name: string) => ({ group: "karpenter.azure.com", kind: "AKSNodeClass", name });
const gcpRef = (name: string) => ({ group: "karpenter.k8s.gcp", kind: "GCENodeClass", name });

describe("nodeClassProvider", () => {
  it("is aws for an EC2NodeClass, eks for a NodeClass, azure for an AKSNodeClass of either version and gcp for a GCENodeClass", () => {
    expect(nodeClassProvider(ec2("a"))).toBe("aws");
    expect(nodeClassProvider(eks("a"))).toBe("eks");
    expect(nodeClassProvider(aks("a"))).toBe("azure");
    expect(nodeClassProvider(aks("a", {}, "v1alpha2"))).toBe("azure");
    expect(nodeClassProvider(gce("a"))).toBe("gcp");
  });
});

describe("nodeClassesEmptyMessage", () => {
  it("names only the node class kinds the cluster serves", () => {
    expect(nodeClassesEmptyMessage(["gcp"], false)).toBe("No GCENodeClass found");
    expect(nodeClassesEmptyMessage(["aws"], false)).toBe("No EC2NodeClass found");
    expect(nodeClassesEmptyMessage(["eks"], false)).toBe("No NodeClass found");
    expect(nodeClassesEmptyMessage(["aws", "eks"], false)).toBe("No EC2NodeClass or NodeClass found");
    expect(nodeClassesEmptyMessage(["aws", "azure"], false)).toBe("No EC2NodeClass or AKSNodeClass found");
  });

  it("names every supported kind when the cluster serves none", () => {
    expect(nodeClassesEmptyMessage([], false)).toBe(
      "No node class of a supported provider is installed (EC2NodeClass, NodeClass of EKS Auto Mode, AKSNodeClass, GCENodeClass)",
    );
  });

  it("is about the filter when there are node classes", () => {
    expect(nodeClassesEmptyMessage(["gcp"], true)).toBe("No results for this filter");
  });
});

describe("nodeClassMetaItems", () => {
  it("summarises an EC2NodeClass, its role and its kubelet settings", () => {
    const nodeClass = ec2("default", {
      amiFamily: "AL2023",
      role: "KarpenterNodeRole-lab",
      amiSelectorTerms: [{ alias: "al2023@latest" }],
      subnetSelectorTerms: [{ tags: { a: "b" } }, { id: "subnet-1" }],
      securityGroupSelectorTerms: [{ id: "sg-1" }],
      kubelet: { maxPods: 58 },
    });
    expect(nodeClassMetaItems(nodeClass)).toEqual([
      { label: "Image Family", value: "AL2023" },
      { label: "Role", value: "KarpenterNodeRole-lab" },
      { label: "AMI Selectors", value: 1 },
      { label: "Subnets", value: 2 },
      { label: "Security Groups", value: 1 },
      { label: "Kubelet Config", value: "✓" },
    ]);
  });

  it("names the instance profile of an EC2NodeClass that has one, and leaves out what is not set", () => {
    expect(nodeClassMetaItems(ec2("p", { instanceProfile: "profile", role: "ignored", kubelet: {} }))).toEqual([
      { label: "Instance Profile", value: "profile" },
    ]);
    expect(nodeClassMetaItems(ec2("empty"))).toEqual([]);
  });

  it("summarises a NodeClass of EKS Auto Mode, its role and its kubelet settings", () => {
    const nodeClass = eks("default", {
      role: "AutoModeNodeRole-lab",
      subnetSelectorTerms: [{ id: "subnet-1" }, { id: "subnet-2" }],
      securityGroupSelectorTerms: [{ id: "sg-1" }],
      podSubnetSelectorTerms: [{ tags: { a: "b" } }],
      podSecurityGroupSelectorTerms: [{ id: "sg-2" }],
      ephemeralStorage: { size: "80Gi", iops: 3000, throughput: 125 },
      advancedCompute: { kubelet: { maxPods: 58 } },
    });
    expect(nodeClassMetaItems(nodeClass)).toEqual([
      { label: "Role", value: "AutoModeNodeRole-lab" },
      { label: "Subnets", value: 2 },
      { label: "Security Groups", value: 1 },
      { label: "Pod Subnets", value: 1 },
      { label: "Pod Security Groups", value: 1 },
      { label: "Ephemeral Storage", value: "80Gi" },
      { label: "Kubelet Config", value: "✓" },
    ]);
  });

  it("names the instance profile of a NodeClass that has one, and leaves out what is not set", () => {
    expect(nodeClassMetaItems(eks("p", { instanceProfile: "profile", advancedCompute: { kubelet: {} } }))).toEqual([
      { label: "Instance Profile", value: "profile" },
    ]);
    expect(nodeClassMetaItems(eks("empty"))).toEqual([]);
  });

  it("summarises an AKSNodeClass of v1beta1 and of v1alpha2 alike", () => {
    for (const version of ["v1beta1", "v1alpha2"]) {
      const nodeClass = aks(
        "default",
        { imageFamily: "AzureLinux", osDiskSizeGB: 128, kubelet: { cpuManagerPolicy: "static" } },
        version,
      );
      expect(nodeClassMetaItems(nodeClass)).toEqual([
        { label: "Image Family", value: "AzureLinux" },
        { label: "OS Disk", value: "128 GB" },
        { label: "Kubelet Config", value: "✓" },
      ]);
    }
  });

  it("summarises a GCENodeClass, its image family and its kubelet configuration", () => {
    const nodeClass = gce("default", {
      serviceAccount: "karpenter-node@lab.iam.gserviceaccount.com",
      imageSelectorTerms: [{ family: "ContainerOptimizedOS", channel: "stable" }],
      disks: [{ boot: true, category: "pd-balanced", sizeGiB: 100 }],
      networkTags: ["karpenter", "web"],
      subnetRangeName: "pods",
      kubeletConfiguration: { maxPods: 64 },
    });
    expect(nodeClassMetaItems(nodeClass)).toEqual([
      { label: "Image Family", value: "ContainerOptimizedOS" },
      { label: "Service Account", value: "karpenter-node@lab.iam.gserviceaccount.com" },
      { label: "Image Selectors", value: 1 },
      { label: "Disks", value: 1 },
      { label: "Network Tags", value: 2 },
      { label: "Subnet Range", value: "pods" },
      { label: "Kubelet Config", value: "✓" },
    ]);
  });

  it("summarises the subnet range names of a GCENodeClass of v0.7.0, as the provider takes them", () => {
    expect(nodeClassMetaItems(gce("a", { imageSelectorTerms: [], subnetRangeNames: ["pods-a", "pods-b"] }))).toEqual([
      { label: "Subnet Ranges", value: "pods-a, pods-b" },
    ]);
    expect(nodeClassMetaItems(gce("a", { imageSelectorTerms: [], subnetRangeNames: ["pods-a"] }))).toEqual([
      { label: "Subnet Range", value: "pods-a" },
    ]);
  });

  it("names the Ubuntu release of a GCENodeClass of v0.9.0, and the family alone without one", () => {
    const imageFamily = (term: object) => nodeClassMetaItems(gce("a", { imageSelectorTerms: [term] }))[0];
    expect(imageFamily({ family: "Ubuntu", osVersion: "24.04", version: "latest" })).toEqual({
      label: "Image Family",
      value: "Ubuntu 24.04",
    });
    expect(imageFamily({ family: "Ubuntu", version: "latest" })).toEqual({ label: "Image Family", value: "Ubuntu" });
  });

  it("does not read the name kubelet of the other providers in a GCENodeClass", () => {
    expect(nodeClassMetaItems(gce("a", { imageSelectorTerms: [], kubelet: { maxPods: 10 } }))).toEqual([]);
  });

  it("does not read the v1beta1 name kubeletConfig", () => {
    expect(nodeClassMetaItems(aks("a", { kubeletConfig: { maxPods: 10 } }))).toEqual([]);
    expect(nodeClassMetaItems(ec2("a", { kubeletConfig: { maxPods: 10 } }))).toEqual([]);
  });
});

describe("nodePoolsOfNodeClass", () => {
  const pools = [
    pool("general", awsRef("default")),
    pool("gpu", awsRef("gpu")),
    pool("eks", eksRef("default")),
    pool("azure", azureRef("default")),
    pool("gcp", gcpRef("default")),
    pool("legacy", { kind: "EC2NodeClass", name: "default" }),
    pool("other-group", { group: "example.com", kind: "EC2NodeClass", name: "default" }),
    pool("no-ref", undefined),
  ];
  const names = (nodeClass: NodeClass) => nodePoolsOfNodeClass(nodeClass, pools).map((np) => np.metadata.name);

  it("matches a NodePool by the group, kind and name of its nodeClassRef", () => {
    expect(names(ec2("default"))).toEqual(["general", "legacy"]);
    // The two node classes of an EKS cluster in migration can have the same name.
    expect(names(eks("default"))).toEqual(["eks"]);
    expect(names(aks("default"))).toEqual(["azure"]);
    expect(names(aks("default", {}, "v1alpha2"))).toEqual(["azure"]);
    expect(names(gce("default"))).toEqual(["gcp"]);
    expect(names(ec2("gpu"))).toEqual(["gpu"]);
    expect(names(ec2("unused"))).toEqual([]);
  });
});

describe("countNodesByPool", () => {
  it("counts the nodes of each NodePool and skips the others", () => {
    const node = (labels?: Record<string, string>) => ({ metadata: { name: "n", labels } }) as unknown as Node;
    const counts = countNodesByPool([
      node({ "karpenter.sh/nodepool": "general" }),
      node({ "karpenter.sh/nodepool": "general" }),
      node({ "karpenter.sh/nodepool": "gpu" }),
      node(),
    ]);
    expect(counts).toEqual({ general: 2, gpu: 1 });
  });
});

describe("nodePoolRowValues", () => {
  it("reads the resources, limits, consolidation and expiry of karpenter.sh/v1", () => {
    const nodePool = pool("general", awsRef("default"), {
      spec: {
        limits: { cpu: "100", memory: "400Gi" },
        disruption: { consolidationPolicy: "WhenEmptyOrUnderutilized" },
      },
      template: { expireAfter: "720h" },
      status: { resources: { cpu: "14", memory: "59687568Ki" } },
    });
    expect(nodePoolRowValues(nodePool)).toEqual({
      cpuUsed: "14",
      memoryUsed: "56.9Gi",
      limitCpu: "100",
      limitMemory: "400Gi",
      consolidation: "WhenEmptyOrUnderutilized",
      expireAfter: "720h",
    });
  });

  it("reads the limits written as numbers, as the API server returns them", () => {
    const nodePool = pool("general", awsRef("default"), {
      spec: { limits: { cpu: 100, memory: 17179869184 } },
    });
    expect(nodePoolRowValues(nodePool)).toMatchObject({ limitCpu: "100", limitMemory: "17179869184" });
  });

  it("does not read the v1beta1 spec.disruption.expireAfter, and shows a dash for what is not set", () => {
    const nodePool = pool("p", awsRef("default"), { spec: { disruption: { expireAfter: "24h" } } });
    expect(nodePoolRowValues(nodePool)).toEqual({
      cpuUsed: "—",
      memoryUsed: "—",
      limitCpu: "—",
      limitMemory: "—",
      consolidation: "—",
      expireAfter: "—",
    });
  });

  it("shows Never as the expiry of a NodePool whose nodes do not expire", () => {
    expect(nodePoolRowValues(pool("p", awsRef("d"), { template: { expireAfter: "Never" } })).expireAfter).toBe("Never");
  });
});
