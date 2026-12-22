// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hostStore, loadError } from "../../../test/host-store";
import { useKarpenterDashboardData } from "../data/use-dashboard-data";
import { KarpenterDashboard } from "./dashboard";

const crds = hostStore("/apis/apiextensions.k8s.io/v1/customresourcedefinitions");
const empty = hostStore();
let nodePools: typeof empty | undefined;

vi.mock("../data/use-dashboard-data", () => ({ useKarpenterDashboardData: vi.fn() }));

vi.mock("../data/stores", () => ({
  getCrdStore: () => crds,
  getNodePoolStore: () => nodePools,
  getNodeStore: () => empty,
  getNodeClaimStore: () => undefined,
  getNodeOverlayStore: () => undefined,
  getPodStore: () => empty,
  getNamespaceStore: () => empty,
}));

const page = () => <KarpenterDashboard extension={{} as never} />;

afterEach(() => {
  cleanup();
  nodePools = undefined;
  runInAction(() => (crds.loadErrors = []));
});

describe("KarpenterDashboard", () => {
  it("says that Karpenter is not installed", () => {
    vi.mocked(useKarpenterDashboardData).mockReturnValue({ status: "not-installed" });
    render(page());

    expect(screen.getByText("Karpenter is not installed")).toBeTruthy();
    expect(screen.queryByText(/could not be read/i)).toBeNull();
  });

  it("says that the CRDs could not be read, and why", () => {
    runInAction(() => (crds.loadErrors = [loadError(403)]));
    vi.mocked(useKarpenterDashboardData).mockReturnValue({ status: "not-readable" });
    render(page());

    expect(screen.getByText("The CRDs could not be read")).toBeTruthy();
    expect(screen.getByText("Could not read Custom Resource Definitions: access denied (403).")).toBeTruthy();
    expect(screen.queryByText("Karpenter is not installed")).toBeNull();
  });

  it("shows the tabs when the NodePools are served although the CRDs could not be read", () => {
    nodePools = empty;
    runInAction(() => (crds.loadErrors = [loadError(403)]));
    vi.mocked(useKarpenterDashboardData).mockReturnValue({ status: "ready", version: "installed" });
    render(page());

    expect(screen.getByText("Scaling Decisions")).toBeTruthy();
    expect(screen.queryByText(/could not be read/i)).toBeNull();
  });
});
