// What the details of a NodeClass of eks.amazonaws.com/v1 show of its fields, as text: the network interfaces, the
// huge pages, the kubelet settings and the certificate bundles. What its selector terms resolved to has the shape of
// karpenter.k8s.aws/v1, in ec2nodeclass-fields.ts.

import { formatNetworkInterface } from "./ec2nodeclass-fields";
import { fieldTexts } from "./fields";

import type { CertificateBundle, HugePageEntry, Kubelet, NetworkInterface } from "../api/nodeclass/nodeclass-v1-types";

/** A network interface: its card and device index, its type, then its secondary addresses or prefixes. */
export function formatEKSNetworkInterface(networkInterface: NetworkInterface): string {
  const { secondaryIPv4Count, secondaryIPv4PrefixCount } = networkInterface;
  return [
    formatNetworkInterface(networkInterface),
    secondaryIPv4Count === undefined ? undefined : `secondary IPv4 addresses ${secondaryIPv4Count}`,
    secondaryIPv4PrefixCount === undefined ? undefined : `secondary IPv4 prefixes ${secondaryIPv4PrefixCount}`,
  ]
    .filter((part) => part !== undefined)
    .join(", ");
}

/** The huge pages of a size that a node reserves: `512 x 2Mi`. */
export function formatHugePageEntry(entry: HugePageEntry): string {
  return `${entry.count} x ${entry.size}`;
}

/** The kubelet settings, `field: value`, without the eviction thresholds, which have maps of their own. */
export function kubeletTexts(kubelet: Kubelet | undefined): string[] {
  return fieldTexts({ ...kubelet, eviction: undefined });
}

const certificatePattern = /-----BEGIN CERTIFICATE-----/g;

/** The certificates of a bundle in the PEM format, decoded from base64; `undefined` when they are not base64. */
export function decodeCertificateBundle(bundle: CertificateBundle): string | undefined {
  try {
    // A bundle can have comments that are not ASCII, such as the name of an authority.
    return new TextDecoder().decode(Uint8Array.from(atob(bundle.data), (char) => char.charCodeAt(0)));
  } catch {
    return undefined;
  }
}

/** What a collapsed certificate bundle says before it is opened: its name, and the number of its certificates. */
export function certificateBundleSummary(bundle: CertificateBundle): string {
  const pem = decodeCertificateBundle(bundle);
  const count = pem?.match(certificatePattern)?.length ?? 0;
  const content = pem === undefined ? "not base64" : `${count} certificate${count === 1 ? "" : "s"}`;
  return bundle.name ? `${bundle.name}: ${content}` : content;
}
