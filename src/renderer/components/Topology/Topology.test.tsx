// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hostStore, loadError } from "../../../../test/host-store";
import { Topology } from "./Topology";

const nodes = hostStore("/api/v1/nodes");
const pods = hostStore("/api/v1/pods");
const namespaces = hostStore("/api/v1/namespaces");
const nodePools = hostStore("/apis/karpenter.sh/v1/nodepools");

vi.mock("../../data/stores", () => ({
  getNodeStore: () => nodes,
  getPodStore: () => pods,
  getNamespaceStore: () => namespaces,
  getNodePoolStore: () => nodePools,
}));

afterEach(() => {
  cleanup();
  runInAction(() => [nodes, pods, namespaces, nodePools].forEach((store) => (store.loadErrors = [])));
});

describe("Topology", () => {
  it("tells nodes that could not be read from none", () => {
    render(<Topology nodePools={[]} allNodes={[]} />);
    expect(screen.getByText("No nodes found in the cluster.")).toBeTruthy();
    expect(screen.queryByText(/Could not read/)).toBeNull();

    act(() => runInAction(() => (nodes.loadErrors = [loadError(403)])));
    expect(screen.queryByText("No nodes found in the cluster.")).toBeNull();
    expect(screen.getByText("Could not read Nodes: access denied (403).")).toBeTruthy();
  });

  it("says that the pods, or the namespaces they are loaded for, could not be read", () => {
    runInAction(() => {
      pods.loadErrors = [loadError(403)];
      namespaces.loadErrors = [loadError(403)];
    });
    render(<Topology nodePools={[]} allNodes={[]} />);

    expect(screen.getByText("Could not read Pods: access denied (403). The pod counts leave them out.")).toBeTruthy();
    expect(screen.getByText(/^Could not read Namespaces: access denied \(403\)\./)).toBeTruthy();
    expect(screen.getByText("No nodes found in the cluster.")).toBeTruthy();
  });
});
