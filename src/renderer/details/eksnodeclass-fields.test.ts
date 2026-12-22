import { describe, expect, it } from "vitest";
import {
  certificateBundleSummary,
  decodeCertificateBundle,
  formatEKSNetworkInterface,
  formatHugePageEntry,
  kubeletTexts,
} from "./eksnodeclass-fields";

const pem = "-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----\n";
const base64 = (text: string) => Buffer.from(text, "utf8").toString("base64");

describe("formatEKSNetworkInterface", () => {
  it("writes the card, the device index and the type", () => {
    expect(formatEKSNetworkInterface({ networkCardIndex: 1, deviceIndex: 1, interfaceType: "efa-only" })).toBe(
      "card 1, device 1: efa-only",
    );
  });

  it("writes the secondary addresses or prefixes, zero included", () => {
    const primary = { networkCardIndex: 0, deviceIndex: 0, interfaceType: "interface" } as const;
    expect(formatEKSNetworkInterface({ ...primary, secondaryIPv4Count: 0 })).toBe(
      "card 0, device 0: interface, secondary IPv4 addresses 0",
    );
    expect(formatEKSNetworkInterface({ ...primary, secondaryIPv4PrefixCount: 2 })).toBe(
      "card 0, device 0: interface, secondary IPv4 prefixes 2",
    );
  });
});

describe("formatHugePageEntry", () => {
  it("writes the count and the size", () => {
    expect(formatHugePageEntry({ count: 512, size: "2Mi" })).toBe("512 x 2Mi");
  });
});

describe("kubeletTexts", () => {
  it("writes the settings, without the eviction thresholds", () => {
    expect(
      kubeletTexts({
        maxPods: 58,
        cpuManager: { policy: "static", policyOptions: ["full-pcpus-only"] },
        eviction: { hard: { "memory.available": "5%" } },
        singleProcessOOMKill: false,
      }),
    ).toEqual([
      "maxPods: 58",
      "cpuManager: policy=static, policyOptions=full-pcpus-only",
      "singleProcessOOMKill: false",
    ]);
  });

  it("is nothing without settings", () => {
    expect(kubeletTexts(undefined)).toEqual([]);
  });
});

describe("the certificate bundles", () => {
  it("decodes the certificates, with comments that are not ASCII", () => {
    expect(decodeCertificateBundle({ data: base64(`# Główny urząd\n${pem}`) })).toBe(`# Główny urząd\n${pem}`);
  });

  it("counts the certificates of a bundle, after its name when it has one", () => {
    expect(certificateBundleSummary({ name: "corporate-ca", data: base64(pem) })).toBe("corporate-ca: 1 certificate");
    expect(certificateBundleSummary({ data: base64(pem + pem) })).toBe("2 certificates");
    expect(certificateBundleSummary({ name: "empty", data: base64("text") })).toBe("empty: 0 certificates");
  });

  it("says so when the data is not base64", () => {
    expect(decodeCertificateBundle({ data: "a" })).toBeUndefined();
    expect(certificateBundleSummary({ name: "broken", data: "a" })).toBe("broken: not base64");
  });
});
