// @vitest-environment jsdom

import { Renderer } from "@freelensapp/extensions";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hostStore, loadError } from "../../../test/host-store";
import { NodeClass as EKSNodeClass } from "../api/nodeclass/nodeclass-v1";
import { NodePool } from "../api/nodepool/nodepool-v1";
import { useSubscribedStores } from "../data/use-subscribed-stores";
import { EKSNodeClassDetails } from "./eksnodeclass-details";

const lastTransitionTime = "2026-12-22T12:15:59Z";

const nodePool = (name: string, nodeClassRef: { group: string; kind: string; name: string }) =>
  new NodePool({
    apiVersion: "karpenter.sh/v1",
    kind: "NodePool",
    metadata: { name, uid: name, resourceVersion: "1", selfLink: "" },
    spec: { template: { spec: { nodeClassRef, requirements: [] } } },
  });

const eksRef = (name: string) => ({ group: "eks.amazonaws.com", kind: "NodeClass", name });

// The NodePools of the fixtures of the integration tests, and one of self-hosted Karpenter, whose EC2NodeClass has the
// name of the NodeClass default.
const nodePools = [
  nodePool("general-purpose", eksRef("default")),
  nodePool("system", eksRef("default")),
  nodePool("batch", eksRef("batch")),
  nodePool("self-hosted", { group: "karpenter.k8s.aws", kind: "EC2NodeClass", name: "default" }),
];

// default of the fixtures, as EKS Auto Mode creates it.
const defaultClass = new EKSNodeClass({
  apiVersion: "eks.amazonaws.com/v1",
  kind: "NodeClass",
  metadata: { name: "default", uid: "1", resourceVersion: "1", selfLink: "" },
  spec: {
    role: "AutoModeNodeRole-lab",
    ephemeralStorage: { iops: 3000, size: "80Gi", throughput: 125 },
    networkPolicy: "DefaultAllow",
    networkPolicyEventLogs: "Disabled",
    snatPolicy: "Random",
    subnetSelectorTerms: [{ id: "subnet-0123456789abcdef1" }],
    securityGroupSelectorTerms: [{ id: "sg-0123456789abcdef0" }],
  },
  status: {
    instanceProfile: "eks-eu-central-1-lab-1234567890123456789",
    subnets: [{ id: "subnet-0123456789abcdef1", zone: "eu-central-1c", zoneID: "euc1-az1" }],
    securityGroups: [{ id: "sg-0123456789abcdef0", name: "eks-cluster-sg-lab-123456789" }],
    conditions: [
      "SubnetsReady",
      "SecurityGroupsReady",
      "PodSubnetsReady",
      "PodSecurityGroupsReady",
      "InstanceProfileReady",
      "CapacityReservationsReady",
      "PlacementGroupReady",
      "ValidationSucceeded",
      "Ready",
    ].map((type) => ({ type, status: "True", reason: type, message: "", lastTransitionTime })),
  },
});

// Every other field of the spec, with an instance profile in place of the role, and subnets that were not found.
const customClass = new EKSNodeClass({
  apiVersion: "eks.amazonaws.com/v1",
  kind: "NodeClass",
  metadata: { name: "batch", uid: "2", resourceVersion: "1", selfLink: "" },
  spec: {
    instanceProfile: "AutoModeNodeInstanceProfile-lab",
    ephemeralStorage: { size: "200Gi", kmsKeyID: "alias/lab" },
    subnetSelectorTerms: [{ tags: { tier: "private" } }],
    securityGroupSelectorTerms: [{ name: "lab-node" }],
    podSubnetSelectorTerms: [{ tags: { tier: "pods" } }],
    podSecurityGroupSelectorTerms: [{ id: "sg-0123456789abcdef9" }],
    capacityReservationSelectorTerms: [{ id: "cr-0123456789abcdef0" }],
    placementGroupSelector: { name: "lab-cluster" },
    advancedNetworking: {
      associatePublicIPAddress: false,
      connectionTracking: { udpTimeout: 30 },
      coredns: { configMapRef: { name: "custom-corefile" } },
      enableV4Egress: true,
      enableV6Egress: false,
      httpsProxy: "http://proxy.example.com:3128",
      ipv4PrefixSize: "32",
      networkInterfaces: [
        { networkCardIndex: 0, deviceIndex: 0, interfaceType: "interface", secondaryIPv4PrefixCount: 2 },
      ],
      noProxy: ["169.254.169.254", ".example.com"],
      sourceDestCheck: "DisabledPrimaryENI",
    },
    advancedSecurity: { fips: true, kernelLockdown: "Integrity" },
    advancedCompute: {
      hugepages: { pages: [{ count: 512, size: "2Mi" }], transparent: { enabled: "madvise" } },
      kernel: { sysctl: { "vm.max_map_count": 262144 } },
      kubelet: { maxPods: 58, eviction: { hard: { "memory.available": "5%" } } },
    },
    certificateBundles: [
      { name: "corporate-ca", data: btoa("-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----\n") },
      { data: btoa("no certificate") },
    ],
    tags: { team: "platform" },
    context: "lab-context",
  },
  status: {
    capacityReservations: [
      {
        id: "cr-0123456789abcdef0",
        instanceType: "p5.48xlarge",
        availabilityZone: "eu-central-1a",
        reservationType: "capacity-block",
        state: "active",
        instanceMatchCriteria: "targeted",
        ownerID: "123456789012",
      },
    ],
    conditions: [
      {
        type: "SubnetsReady",
        status: "False",
        reason: "SubnetsNotFound",
        message: "SubnetSelector did not match any Subnets",
        lastTransitionTime,
      },
      {
        type: "PodSubnetsReady",
        status: "Unknown",
        reason: "AwaitingReconciliation",
        message: "object is awaiting reconciliation",
        lastTransitionTime,
      },
      {
        type: "Ready",
        status: "False",
        reason: "UnhealthyDependents",
        message: "SubnetsReady=False",
        lastTransitionTime,
      },
    ],
  },
});

const nodePoolStore = hostStore("/apis/karpenter.sh/v1/nodepools", nodePools);

vi.mock("../data/stores", () => ({
  getNodePoolStore: () => nodePoolStore,
}));

vi.mock("../data/use-subscribed-stores", () => ({ useSubscribedStores: vi.fn() }));

afterEach(() => {
  cleanup();
  runInAction(() => Object.assign(nodePoolStore, { items: nodePools, loadErrors: [] }));
  vi.clearAllMocks();
});

describe("EKSNodeClassDetails", () => {
  it("shows the NodeClass that EKS Auto Mode creates, each selector next to what it resolved to", () => {
    render(<EKSNodeClassDetails object={defaultClass} />);

    for (const text of [
      "AutoModeNodeRole-lab",
      "eks-eu-central-1-lab-1234567890123456789",
      "id: subnet-0123456789abcdef1",
      "subnet-0123456789abcdef1 (eu-central-1c, euc1-az1)",
      "id: sg-0123456789abcdef0",
      "sg-0123456789abcdef0 (eks-cluster-sg-lab-123456789)",
      "size: 80Gi",
      "iops: 3000",
      "throughput: 125",
      "DefaultAllow",
      "Disabled",
      "Random",
    ]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
  });

  it("hides what is not set, also when the conditions of its sections are True", () => {
    render(<EKSNodeClassDetails object={defaultClass} />);

    for (const name of [
      "Not Ready",
      "Not Validated",
      "Pod Subnets",
      "Pod Security Groups",
      "Capacity Reservations",
      "Placement Group",
      "HTTPS Proxy",
      "IPv4 Egress",
      "Security",
      "Compute",
      "Tags",
      "Context",
    ]) {
      expect(screen.queryByText(name)).toBeNull();
    }
  });

  it("shows the selectors and the settings of a NodeClass that has every one", () => {
    render(<EKSNodeClassDetails object={customClass} />);

    for (const text of [
      "AutoModeNodeInstanceProfile-lab",
      "tags: tier=private",
      "name: lab-node",
      "tags: tier=pods",
      "id: sg-0123456789abcdef9",
      "id: cr-0123456789abcdef0",
      "cr-0123456789abcdef0 p5.48xlarge in eu-central-1a (capacity-block, active, targeted match, owner 123456789012)",
      "name: lab-cluster",
      "kmsKeyID: alias/lab",
      "udpTimeout: 30",
      "custom-corefile",
      "http://proxy.example.com:3128",
      "32",
      "card 0, device 0: interface, secondary IPv4 prefixes 2",
      "169.254.169.254",
      ".example.com",
      "DisabledPrimaryENI",
      "Integrity",
      "512 x 2Mi",
      "enabled: madvise",
      "vm.max_map_count: 262144",
      "maxPods: 58",
      "hard: memory.available=5%",
      "corporate-ca: 1 certificate",
      "0 certificates",
      "team=platform",
      "lab-context",
    ]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    expect(screen.getByText(/BEGIN CERTIFICATE/)).toBeTruthy();
    // FIPS and IPv4 Egress, then Associate Public IP Address and IPv6 Egress.
    expect(screen.getAllByText("True")).toHaveLength(2);
    expect(screen.getAllByText("False")).toHaveLength(2);
    expect(screen.queryByText("Role")).toBeNull();
  });

  it("shows why a NodeClass is not ready, at the selectors that did not resolve", () => {
    render(<EKSNodeClassDetails object={customClass} />);

    expect(screen.getByText("False, UnhealthyDependents: SubnetsReady=False")).toBeTruthy();
    expect(screen.getByText("False, SubnetsNotFound: SubnetSelector did not match any Subnets")).toBeTruthy();
    expect(screen.getByText("Unknown, AwaitingReconciliation: object is awaiting reconciliation")).toBeTruthy();
  });

  it("opens a NodePool that uses it in the drawer, and lists none of an EC2NodeClass of the same name", () => {
    render(<EKSNodeClassDetails object={defaultClass} />);

    expect(screen.queryByText("batch")).toBeNull();
    expect(screen.queryByText("self-hosted")).toBeNull();
    fireEvent.click(screen.getByText("system"));
    expect(Renderer.Navigation.showDetails).toHaveBeenLastCalledWith("/apis/karpenter.sh/v1/nodepools/system");
    fireEvent.click(screen.getByText("general-purpose"));
    expect(Renderer.Navigation.showDetails).toHaveBeenLastCalledWith("/apis/karpenter.sh/v1/nodepools/general-purpose");
  });

  it("shows a role that is set to an empty text, whose printer column is hidden", () => {
    const empty = new EKSNodeClass({
      apiVersion: "eks.amazonaws.com/v1",
      kind: "NodeClass",
      metadata: { name: "empty", uid: "empty", resourceVersion: "1", selfLink: "" },
      spec: { role: "", subnetSelectorTerms: [], securityGroupSelectorTerms: [] },
    });
    render(<EKSNodeClassDetails object={empty} />);

    expect(screen.getByText("Role").nextSibling?.textContent).toBe("");
  });

  it("subscribes to the store of the NodePools", () => {
    render(<EKSNodeClassDetails object={defaultClass} />);

    const [stores] = vi.mocked(useSubscribedStores).mock.calls[0] ?? [];
    expect(stores?.map((store) => store?.api.apiBase)).toEqual(["/apis/karpenter.sh/v1/nodepools"]);
  });

  it("tells NodePools that could not be read from none that uses it", () => {
    runInAction(() => (nodePoolStore.items = []));
    render(<EKSNodeClassDetails object={defaultClass} />);
    expect(screen.getByText("None")).toBeTruthy();

    act(() => runInAction(() => (nodePoolStore.loadErrors = [loadError(403)])));
    expect(screen.queryByText("None")).toBeNull();
    expect(screen.getByText("Could not read Node Pools: access denied (403).")).toBeTruthy();
  });
});
