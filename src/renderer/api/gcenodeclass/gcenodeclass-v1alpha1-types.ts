// The spec and status types of karpenter.k8s.gcp/v1alpha1 (GCENodeClass), after the Go types of
// karpenter-gcp/karpenter-provider-gcp v0.9.0 (pkg/apis/v1alpha1) and the optional fields of its generated CRD.

import type { Condition, NodeSelectorRequirement } from "../types";

export type ImageFamily = "Ubuntu" | "ContainerOptimizedOS";

export type ConfidentialInstanceType = "SEV" | "SEV_SNP" | "TDX";

export type GPUDriverVersion = "default" | "latest" | "disabled";

export type LocalSSDMode = "RawBlock" | "Ephemeral";

export type GPUSharingStrategy = "TimeSharing";

export interface GCENodeClassSpec {
  serviceAccount?: string;
  disks?: Disk[];
  imageSelectorTerms: ImageSelectorTerm[];
  imageFamily?: ImageFamily;
  /** Deprecated by the provider in favour of `subnetRangeNames` with one name; the two are mutually exclusive. */
  subnetRangeName?: string;
  subnetRangeNames?: string[];
  kubeletConfiguration?: KubeletConfiguration;
  linuxNodeConfig?: LinuxNodeConfig;
  labels?: Record<string, string>;
  metadata?: Record<string, string>;
  networkTags?: NetworkTag[];
  resourceManagerTags?: Record<string, ResourceManagerTagValue>;
  shieldedInstanceConfig?: ShieldedInstanceConfig;
  minCpuPlatform?: string;
  gvnic?: VirtualNIC;
  advancedMachineFeatures?: AdvancedMachineFeatures;
  confidentialInstanceType?: ConfidentialInstanceType;
  networkConfig?: NetworkConfig;
  autoGPUTaint?: boolean;
  gpuDriverVersion?: GPUDriverVersion;
  gpuSharingConfig?: GPUSharingConfig;
  localSsdMode?: LocalSSDMode;
  /** A `metav1.Duration` of at most two minutes, such as `120s`. */
  preemptionNoticeDuration?: string;
}

export interface GPUSharingConfig {
  strategy: GPUSharingStrategy;
  maxSharedClientsPerGPU: number;
}

export interface VirtualNIC {
  enabled: boolean;
}

export interface NetworkConfig {
  enablePrivateNodes?: boolean;
  canIpForward?: boolean;
  subnetwork?: string;
  additionalNetworkInterfaces?: AdditionalNetworkInterface[];
}

export interface AdditionalNetworkInterface {
  network?: string;
  subnetwork: string;
}

/** `Ubuntu2404` and `Ubuntu2204` are deprecated by the provider in favour of `Ubuntu` with an `osVersion`. */
export type ImageSelectorFamily = "ContainerOptimizedOS" | "Ubuntu" | "Ubuntu2404" | "Ubuntu2204";

export type ImageChannel = "rapid" | "regular" | "stable" | "extended" | "cluster";

export interface ImageSelectorTerm {
  /** Deprecated by the provider in favour of `family` with `channel` or `version`. */
  alias?: string;
  id?: string;
  family?: ImageSelectorFamily;
  /** The Ubuntu release of the family `Ubuntu`: one such as `24.04`, or `default`, which none means too. */
  osVersion?: string;
  channel?: ImageChannel;
  version?: string;
}

/** A kubelet resource quantity or percentage, such as `100m`, `1Gi` or `10%`. */
export type KubeletQuantity = string;

export type CPUManagerPolicy = "none" | "static";

export interface KubeletConfiguration {
  clusterDNS?: string[];
  maxPods?: number;
  podsPerCore?: number;
  systemReserved?: Record<string, KubeletQuantity>;
  kubeReserved?: Record<string, KubeletQuantity>;
  evictionHard?: Record<string, KubeletQuantity>;
  evictionSoft?: Record<string, KubeletQuantity>;
  /** `metav1.Duration` values, such as `1m30s`. */
  evictionSoftGracePeriod?: Record<string, string>;
  evictionMaxPodGracePeriod?: number;
  imageGCHighThresholdPercent?: number;
  imageGCLowThresholdPercent?: number;
  cpuCFSQuota?: boolean;
  cpuManagerPolicy?: CPUManagerPolicy;
  serializeImagePulls?: boolean;
  maxParallelImagePulls?: number;
  failSwapOn?: boolean;
  memorySwap?: MemorySwapConfiguration;
  /** A `metav1.Duration`, such as `30s`. */
  shutdownGracePeriod?: string;
  /** A `metav1.Duration` of at most `shutdownGracePeriod`, such as `15s`. */
  shutdownGracePeriodCriticalPods?: string;
}

export type SwapBehavior = "NoSwap" | "LimitedSwap";

export interface MemorySwapConfiguration {
  swapBehavior?: SwapBehavior;
}

export interface Disk {
  sizeGiB?: number;
  category?: DiskCategory;
  boot?: boolean;
  secondaryBootImage?: string;
  deviceName?: string;
  secondaryBootMode?: SecondaryBootDiskMode;
  kmsKeyName?: string;
  kmsKeyServiceAccount?: string;
  provisionedIOPS?: number;
  provisionedThroughput?: number;
}

export type DiskCategory =
  | "hyperdisk-balanced"
  | "hyperdisk-balanced-high-availability"
  | "hyperdisk-extreme"
  | "hyperdisk-ml"
  | "hyperdisk-throughput"
  | "pd-balanced"
  | "pd-extreme"
  | "pd-ssd"
  | "pd-standard";

export type SecondaryBootDiskMode = "MODE_UNSPECIFIED" | "CONTAINER_IMAGE_CACHE";

/** A GCE network tag: lowercase letters, digits and hyphens, RFC 1035. */
export type NetworkTag = string;

/** A resource manager tag value: `tagValues/{id}`, or the short name of the value. */
export type ResourceManagerTagValue = string;

export interface ShieldedInstanceConfig {
  enableSecureBoot?: boolean;
  enableVtpm?: boolean;
  enableIntegrityMonitoring?: boolean;
}

export interface LinuxNodeConfig {
  hugepages?: HugepagesConfig;
  swapConfig?: SwapConfig;
}

export interface HugepagesConfig {
  hugepageSize2m?: number;
  hugepageSize1g?: number;
}

export interface SwapConfig {
  enabled?: boolean;
  encryptionConfig?: SwapEncryptionConfig;
  bootDiskProfile?: SwapBootDiskProfile;
}

export interface SwapEncryptionConfig {
  disabled?: boolean;
}

export interface SwapBootDiskProfile {
  swapSizeGib?: number;
}

export interface AdvancedMachineFeatures {
  enableNestedVirtualization?: boolean;
  threadsPerCore?: 1 | 2;
}

export interface GCENodeClassStatus {
  images?: Image[];
  subnetRanges?: SubnetRangeStatus[];
  conditions?: Condition[];
}

export interface SubnetRangeStatus {
  name: string;
  totalFreeIP?: number;
}

export interface Image {
  sourceImage: string;
  /** The GKE release new nodes with this image are bootstrapped with, such as `1.33.6-gke.1046000`. */
  kubernetesVersion?: string;
  requirements: NodeSelectorRequirement[];
}
