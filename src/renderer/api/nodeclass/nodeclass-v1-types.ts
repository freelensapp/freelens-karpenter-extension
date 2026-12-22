// The spec and status types of eks.amazonaws.com/v1 (NodeClass), after the CRD of an EKS Auto Mode cluster,
// integration/fixtures/eks-auto/crds/eks.amazonaws.com_nodeclasses.yaml: the controller is closed source, so there are
// no Go types to follow. The structs are named after their fields, and after those of karpenter.k8s.aws/v1 where that
// API has the same.

import type { Condition } from "../types";

export interface SubnetSelectorTerm {
  tags?: Record<string, string>;
  id?: string;
}

export interface SecurityGroupSelectorTerm {
  tags?: Record<string, string>;
  id?: string;
  name?: string;
}

export interface CapacityReservationSelectorTerm {
  tags?: Record<string, string>;
  id?: string;
  ownerID?: string;
}

/** Either the name or the id of the placement group. */
export interface PlacementGroupSelector {
  name?: string;
  id?: string;
}

/** The volume of the node's data. The API server defaults every field but the key. */
export interface EphemeralStorage {
  iops?: number;
  kmsKeyID?: string;
  size?: string;
  throughput?: number;
}

export type NetworkPolicy = "DefaultAllow" | "DefaultDeny";

export type NetworkPolicyEventLogs = "Enabled" | "Disabled";

export type SNATPolicy = "Random" | "Disabled";

export interface ConnectionTracking {
  tcpEstablishedTimeout?: number;
  udpStreamTimeout?: number;
  udpTimeout?: number;
}

/** A ConfigMap of the namespace `kube-system`, with a `Corefile` key. */
export interface ConfigMapReference {
  name: string;
}

export interface CoreDNS {
  configMapRef: ConfigMapReference;
}

export type IPv4PrefixSize = "32" | "Auto";

export type InterfaceType = "interface" | "efa-only";

export interface NetworkInterface {
  networkCardIndex: number;
  deviceIndex: number;
  interfaceType: InterfaceType;
  secondaryIPv4Count?: number;
  secondaryIPv4PrefixCount?: number;
}

export type SourceDestCheck = "DisabledPrimaryENI";

export interface AdvancedNetworking {
  associatePublicIPAddress?: boolean;
  connectionTracking?: ConnectionTracking;
  coredns?: CoreDNS;
  enableV4Egress?: boolean;
  enableV6Egress?: boolean;
  httpsProxy?: string;
  ipv4PrefixSize?: IPv4PrefixSize;
  networkInterfaces?: NetworkInterface[];
  noProxy?: string[];
  sourceDestCheck?: SourceDestCheck;
}

export type KernelLockdown = "Integrity" | "None";

export interface AdvancedSecurity {
  fips?: boolean;
  kernelLockdown?: KernelLockdown;
}

export type HugePageSize = "2Mi" | "1Gi";

export interface HugePageEntry {
  count: number;
  size: HugePageSize;
}

export type TransparentHugepagesDefrag = "always" | "defer" | "defer+madvise" | "madvise" | "never";

export type TransparentHugepagesEnabled = "always" | "madvise" | "never";

export interface TransparentHugepages {
  defrag?: TransparentHugepagesDefrag;
  enabled?: TransparentHugepagesEnabled;
}

export interface Hugepages {
  pages?: HugePageEntry[];
  transparent?: TransparentHugepages;
}

export type TCPCongestionControl = "cubic" | "reno";

/** The kernel settings, each under the name of its sysctl, dots included. */
export interface Sysctl {
  "fs.aio-max-nr"?: number;
  "fs.inotify.max_user_instances"?: number;
  "fs.inotify.max_user_watches"?: number;
  "fs.nr_open"?: number;
  "kernel.perf_event_paranoid"?: number;
  "net.core.netdev_max_backlog"?: number;
  "net.core.rmem_max"?: number;
  "net.core.somaxconn"?: number;
  "net.core.wmem_max"?: number;
  "net.ipv4.neigh.default.gc_thresh1"?: number;
  "net.ipv4.neigh.default.gc_thresh2"?: number;
  "net.ipv4.neigh.default.gc_thresh3"?: number;
  "net.ipv4.tcp_congestion_control"?: TCPCongestionControl;
  "net.ipv4.tcp_fin_timeout"?: number;
  "net.ipv4.tcp_keepalive_time"?: number;
  "net.ipv4.tcp_max_syn_backlog"?: number;
  "net.ipv4.tcp_tw_reuse"?: number;
  "user.max_user_namespaces"?: number;
  "vm.dirty_background_ratio"?: number;
  "vm.dirty_expire_centisecs"?: number;
  "vm.dirty_ratio"?: number;
  "vm.dirty_writeback_centisecs"?: number;
  "vm.max_map_count"?: number;
  "vm.swappiness"?: number;
  "vm.watermark_scale_factor"?: number;
}

export interface Kernel {
  sysctl?: Sysctl;
}

export type CPUManagerPolicy = "none" | "static";

export type CPUManagerPolicyOption =
  | "full-pcpus-only"
  | "distribute-cpus-across-numa"
  | "prefer-align-cpus-by-uncorecache"
  | "strict-cpu-reservation";

export interface CPUManager {
  policy: CPUManagerPolicy;
  policyOptions?: CPUManagerPolicyOption[];
}

/** The thresholds and the grace periods are by eviction signal, such as `memory.available`. */
export interface Eviction {
  hard?: Record<string, string>;
  maxPodGracePeriod?: number;
  soft?: Record<string, string>;
  softGracePeriod?: Record<string, string>;
}

export interface Logging {
  containerLogMaxFiles?: number;
  containerLogMaxSize?: string;
}

export type TopologyManagerPolicy = "none" | "best-effort" | "restricted" | "single-numa-node";

export type TopologyManagerScope = "container" | "pod";

export interface TopologyManager {
  policy: TopologyManagerPolicy;
  scope?: TopologyManagerScope;
}

export interface Kubelet {
  allowedUnsafeSysctls?: string[];
  cpuManager?: CPUManager;
  eviction?: Eviction;
  idsPerPod?: number;
  logging?: Logging;
  maxPods?: number;
  podPidsLimit?: number;
  singleProcessOOMKill?: boolean;
  topologyManager?: TopologyManager;
}

export interface AdvancedCompute {
  hugepages?: Hugepages;
  kernel?: Kernel;
  kubelet?: Kubelet;
}

/** `data` is a certificate, or several, in the PEM format, encoded with base64. */
export interface CertificateBundle {
  data: string;
  name?: string;
}

/** Exactly one of `role` and `instanceProfile` is set. */
export interface NodeClassSpec {
  subnetSelectorTerms: SubnetSelectorTerm[];
  securityGroupSelectorTerms: SecurityGroupSelectorTerm[];
  podSubnetSelectorTerms?: SubnetSelectorTerm[];
  podSecurityGroupSelectorTerms?: SecurityGroupSelectorTerm[];
  capacityReservationSelectorTerms?: CapacityReservationSelectorTerm[];
  placementGroupSelector?: PlacementGroupSelector;
  role?: string;
  instanceProfile?: string;
  ephemeralStorage?: EphemeralStorage;
  networkPolicy?: NetworkPolicy;
  networkPolicyEventLogs?: NetworkPolicyEventLogs;
  snatPolicy?: SNATPolicy;
  advancedNetworking?: AdvancedNetworking;
  advancedSecurity?: AdvancedSecurity;
  advancedCompute?: AdvancedCompute;
  certificateBundles?: CertificateBundle[];
  tags?: Record<string, string>;
  context?: string;
}

export interface Subnet {
  id: string;
  zone: string;
  zoneID?: string;
}

export interface SecurityGroup {
  id: string;
  name?: string;
}

export type InstanceMatchCriteria = "open" | "targeted";

export type CapacityReservationType = "default" | "capacity-block";

export type CapacityReservationState = "active" | "expiring";

export interface CapacityReservation {
  availabilityZone: string;
  endTime?: string;
  id: string;
  instanceMatchCriteria: InstanceMatchCriteria;
  instanceType: string;
  interruptible?: boolean;
  ownerID: string;
  reservationType?: CapacityReservationType;
  state?: CapacityReservationState;
}

export interface NodeClassStatus {
  subnets?: Subnet[];
  securityGroups?: SecurityGroup[];
  capacityReservations?: CapacityReservation[];
  instanceProfile?: string;
  conditions?: Condition[];
}
