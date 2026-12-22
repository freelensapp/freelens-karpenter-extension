// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hostStore, loadError } from "../../../../test/host-store";
import { EC2NodeClass } from "../../api/ec2nodeclass/ec2nodeclass-v1";
import { NodeClassesTab } from "./NodeClassesTab";

const nodeClasses = hostStore<EC2NodeClass>(EC2NodeClass.apiBase);
const nodePools = hostStore("/apis/karpenter.sh/v1/nodepools");
const nodes = hostStore("/api/v1/nodes");

vi.mock("../../data/stores", () => ({
  getEC2NodeClassStore: () => nodeClasses,
  getEKSNodeClassStore: () => undefined,
  getAKSNodeClassStore: () => undefined,
  getGCENodeClassStore: () => undefined,
  getNodePoolStore: () => nodePools,
  getNodeStore: () => nodes,
}));

const defaultClass = new EC2NodeClass({
  apiVersion: "karpenter.k8s.aws/v1",
  kind: "EC2NodeClass",
  metadata: { name: "default", uid: "1", resourceVersion: "1", selfLink: "" },
});

afterEach(() => {
  cleanup();
  runInAction(() => {
    nodeClasses.items = [];
    [nodeClasses, nodePools, nodes].forEach((store) => (store.loadErrors = []));
  });
});

describe("NodeClassesTab", () => {
  it("shows a node class on a panel of the host named by it, which its header collapses", () => {
    runInAction(() => (nodeClasses.items = [defaultClass]));
    render(<NodeClassesTab />);

    const card = screen.getByRole("region", { name: "default" });
    expect(card.classList.contains("Card")).toBe(true);
    expect(within(card).getByText("No NodePools associated")).toBeTruthy();

    fireEvent.click(within(card).getByText("EC2NodeClass"));
    expect(within(card).queryByText("No NodePools associated")).toBeNull();
  });

  it("tells node classes that could not be read from none", () => {
    render(<NodeClassesTab />);
    expect(screen.getByText(/^No /)).toBeTruthy();

    act(() => runInAction(() => (nodeClasses.loadErrors = [loadError(403)])));
    expect(screen.queryByText(/^No /)).toBeNull();
    expect(screen.getByText("Could not read EC2 Node Classes: access denied (403).")).toBeTruthy();
  });

  it("tells NodePools that could not be read from none that uses a node class", () => {
    runInAction(() => (nodeClasses.items = [defaultClass]));
    render(<NodeClassesTab />);
    expect(screen.getByText("No NodePools associated")).toBeTruthy();

    act(() => runInAction(() => (nodePools.loadErrors = [loadError(403)])));
    expect(screen.queryByText("No NodePools associated")).toBeNull();
    // Above the cards, and in the card in place of its NodePools.
    expect(screen.getAllByText("Could not read Node Pools: access denied (403).")).toHaveLength(2);
  });
});
