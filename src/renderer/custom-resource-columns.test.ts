import { readFileSync } from "node:fs";
import path from "node:path";
import { load } from "js-yaml";
import { describe, expect, it } from "vitest";
import { ReadyBadge } from "./components/shared/ReadyBadge";
import { customResourceColumns } from "./custom-resource-columns";
import { customResources } from "./custom-resources";

interface CRD {
  spec: {
    group: string;
    names: { kind: string };
    versions: { name: string; additionalPrinterColumns?: { name: string }[] }[];
  };
}

const eksCrds = path.resolve(import.meta.dirname, "../../integration/fixtures/eks-auto/crds");

/** The names of the printer columns of a CRD of EKS Auto Mode, by `<apiVersion> <kind>`. */
function columnsOfFixture(file: string): Record<string, string[]> {
  const { spec } = load(readFileSync(path.join(eksCrds, file), "utf8")) as CRD;
  return Object.fromEntries(
    spec.versions.map((version) => [
      `${spec.group}/${version.name} ${spec.names.kind}`,
      (version.additionalPrinterColumns ?? []).map(({ name }) => name),
    ]),
  );
}

// The printer columns of every modeled version of a kind. No CRD but those of EKS Auto Mode is in this repository, so
// the names of the others are listed, from the CRD of the release: read them again when the types of a kind follow a
// newer one.
const printerColumns: Record<string, string[]> = {
  ...columnsOfFixture("karpenter.sh_nodepools.yaml"),
  ...columnsOfFixture("karpenter.sh_nodeclaims.yaml"),
  ...columnsOfFixture("eks.amazonaws.com_nodeclasses.yaml"),
  // kubernetes-sigs/karpenter v1.15.0
  "karpenter.sh/v1alpha1 NodeOverlay": ["Ready", "Age", "Weight"],
  // aws/karpenter-provider-aws v1.15.0
  "karpenter.k8s.aws/v1 EC2NodeClass": ["Ready", "Age", "Role"],
  // Azure/karpenter-provider-azure v1.14.5
  "karpenter.azure.com/v1beta1 AKSNodeClass": ["Ready", "Age", "ImageFamily"],
  "karpenter.azure.com/v1alpha2 AKSNodeClass": ["Ready", "Age", "ImageFamily"],
  // karpenter-gcp/karpenter-provider-gcp v0.9.0
  "karpenter.k8s.gcp/v1alpha1 GCENodeClass": ["Ready", "Age"],
  "karpenter.k8s.gcp/v1alpha1 GCECustomMachineType": ["MachineType", "Ready", "Age"],
};

/** Every version of every model of `customResources`, as `<apiVersion> <kind>`. */
const modeled = customResources.flatMap(({ kind, crd }) => (crd?.apiVersions ?? []).map((v) => `${v} ${kind}`));

describe("customResourceColumns", () => {
  it("has one entry for every modeled version of a kind with a page", () => {
    const registered = customResourceColumns.flatMap(({ kind, apiVersions }) => apiVersions.map((v) => `${v} ${kind}`));
    expect(registered.sort()).toEqual([...modeled].sort());
  });

  it("has one entry for a kind, AKSNodeClass one for both versions", () => {
    const kinds = customResourceColumns.map(({ kind }) => kind);
    expect(kinds).toEqual([...new Set(kinds)]);
  });

  it.each(modeled)("names every printer column of the CRD of %s but Age, which the host leaves out", (resource) => {
    const { columns } = customResourceColumns.find(({ kind, apiVersions }) =>
      apiVersions.some((version) => `${version} ${kind}` === resource),
    )!;
    const names = printerColumns[resource]?.filter((name) => name !== "Age") ?? [];

    // Every one of these CRDs has Ready; without a name the comparison would say nothing.
    expect(names).toContain("Ready");
    expect(Object.keys(columns).sort()).toEqual([...names].sort());
  });

  it("renders Ready as the list pages do, and hides the others", () => {
    for (const { columns } of customResourceColumns) {
      const { Ready, ...others } = columns;
      expect(Ready).toEqual({ Render: ReadyBadge });
      for (const column of Object.values(others)) expect(column).toEqual({ hidden: true });
    }
  });
});
