// What the details of a GCENodeClass of karpenter.k8s.gcp/v1alpha1 show of its fields, as text: the images its
// selector terms resolved to, its disks, its additional network interfaces, its hugepages, its swap, its GPU sharing
// and its pod ranges, after the Go types of karpenter-gcp/karpenter-provider-gcp v0.9.0.

import { formatRequirement } from "./karpenter-v1";

import type {
  AdditionalNetworkInterface,
  Disk,
  GPUSharingConfig,
  Image,
  LinuxNodeConfig,
  SubnetRangeStatus,
} from "../api/gcenodeclass/gcenodeclass-v1alpha1-types";

/**
 * An image the GCENodeClass resolved: its source image, then the GKE release its nodes are bootstrapped with, which a
 * provider older than v0.9.0 does not write, and the instances it is for.
 */
export function formatImage(image: Image): string {
  const details = [
    image.kubernetesVersion ? `Kubernetes ${image.kubernetesVersion}` : undefined,
    ...(image.requirements ?? []).map(formatRequirement),
  ].filter(Boolean);
  return details.length ? `${image.sourceImage}: ${details.join(", ")}` : image.sourceImage;
}

/**
 * A disk of the instances: the boot disk said so, then its size, its category, the IOPS and throughput provisioned
 * for it, its KMS key and the service account that reaches the key, and its secondary boot image with its mode, or
 * the device name of a data disk, which the provider takes only without a secondary boot image.
 */
export function formatDisk(disk: Disk): string {
  const secondaryBoot = disk.secondaryBootImage
    ? `secondary boot image ${disk.secondaryBootImage}${disk.secondaryBootMode ? ` (${disk.secondaryBootMode})` : ""}`
    : undefined;
  const parts = [
    disk.sizeGiB ? `${disk.sizeGiB} GiB` : undefined,
    disk.category,
    disk.provisionedIOPS === undefined ? undefined : `${disk.provisionedIOPS} IOPS`,
    disk.provisionedThroughput === undefined ? undefined : `${disk.provisionedThroughput} MiB/s`,
    disk.kmsKeyName ? `KMS key ${disk.kmsKeyName}` : undefined,
    disk.kmsKeyServiceAccount ? `KMS key service account ${disk.kmsKeyServiceAccount}` : undefined,
    secondaryBoot,
    disk.deviceName ? `device name ${disk.deviceName}` : undefined,
  ].filter(Boolean);
  const name = disk.boot ? "boot disk" : "disk";
  return parts.length ? `${name}: ${parts.join(", ")}` : name;
}

/** A secondary network interface: its subnetwork, then its network when it names one. */
export function formatAdditionalNetworkInterface(networkInterface: AdditionalNetworkInterface): string {
  return networkInterface.network
    ? `${networkInterface.subnetwork} (network ${networkInterface.network})`
    : networkInterface.subnetwork;
}

/**
 * The static hugepages of `spec.linuxNodeConfig`, one text for each size the node allocates at boot, as a number of
 * pages of that size: `512 pages of 2 MiB`.
 */
export function hugepagesTexts(linuxNodeConfig: LinuxNodeConfig | undefined): string[] {
  const hugepages = linuxNodeConfig?.hugepages;
  return [
    hugepages?.hugepageSize2m ? `${hugepages.hugepageSize2m} pages of 2 MiB` : undefined,
    hugepages?.hugepageSize1g ? `${hugepages.hugepageSize1g} pages of 1 GiB` : undefined,
  ].filter((text): text is string => text !== undefined);
}

/**
 * The swap file of `spec.linuxNodeConfig` that the node creates at boot: `disabled` when it is set and not enabled;
 * when enabled, its size on the boot disk, or the automatic size that GKE derives from the memory of the machine, and
 * whether it is encrypted, which it is unless its encryption is disabled: `enabled, 8 GiB, encrypted`. Nothing
 * without a swap config.
 */
export function swapText(linuxNodeConfig: LinuxNodeConfig | undefined): string | undefined {
  const swap = linuxNodeConfig?.swapConfig;
  if (!swap) return undefined;
  if (!swap.enabled) return "disabled";

  const size = swap.bootDiskProfile?.swapSizeGib;
  const encryption = swap.encryptionConfig?.disabled ? "not encrypted" : "encrypted";
  return `enabled, ${size === undefined ? "automatic size" : `${size} GiB`}, ${encryption}`;
}

/** The GPU sharing of `spec.gpuSharingConfig`: its strategy and how many containers share a GPU. */
export function formatGPUSharing(config: GPUSharingConfig): string {
  return `${config.strategy}, ${config.maxSharedClientsPerGPU} clients per GPU`;
}

/**
 * A pod range the provider considered for launch, of `status.subnetRanges`: its name, then its free IPv4 addresses as
 * Compute reported them, `pods-a: 3840 free IPs`; the name alone while the count is not known.
 */
export function formatSubnetRange(range: SubnetRangeStatus): string {
  return range.totalFreeIP === undefined ? range.name : `${range.name}: ${range.totalFreeIP} free IPs`;
}
