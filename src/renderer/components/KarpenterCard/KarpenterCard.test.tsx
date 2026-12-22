// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hostStore, loadError } from "../../../../test/host-store";
import { NodePool } from "../../api/nodepool/nodepool-v1";
import { STATUS_BORDER_COLOR } from "../../config/theme";
import { KarpenterCard, NodesList } from "./KarpenterCard";

import type { Node } from "../../utils/kube-helpers";

const eventStore = hostStore<object>("/api/v1/events");

// No event in the store, no pod, no NodeOverlay.
vi.mock("../../data/stores", () => ({
  getKarpenterEventStore: () => eventStore,
  getNodeOverlayStore: () => undefined,
  getPodStore: () => ({ items: [] }),
  karpenterEventNamespaces: ["default"],
}));

vi.mock("../../data/node-metrics", () => ({
  useNodeMetrics: vi.fn(),
  getNodeUsage: () => ({ cpu: 0.5, memory: 1024 ** 3 }),
}));

const nodePool = new NodePool({
  apiVersion: "karpenter.sh/v1",
  kind: "NodePool",
  metadata: { name: "general", uid: "general", resourceVersion: "1", selfLink: "" },
  spec: {
    template: {
      spec: { nodeClassRef: { group: "karpenter.k8s.aws", kind: "EC2NodeClass", name: "default" }, requirements: [] },
    },
  },
  status: { conditions: [{ type: "Ready", status: "True" }] },
});

const node = {
  metadata: {
    name: "ip-10-0-1-11",
    creationTimestamp: "2026-10-16T08:00:00Z",
    labels: { "karpenter.sh/nodepool": "general", "node.kubernetes.io/instance-type": "m5.large" },
  },
  spec: {},
  status: { conditions: [{ type: "Ready", status: "True" }] },
  getName: () => "ip-10-0-1-11",
} as unknown as Node;

afterEach(cleanup);

beforeEach(() => {
  runInAction(() => Object.assign(eventStore, { items: [], isLoaded: true, isLoading: false, loadErrors: [] }));
});

describe("KarpenterCard", () => {
  it.each([
    ["True", "Ready"],
    ["False", "NotReady"],
    [undefined, "Unknown"],
  ] as const)("is a panel of the host named by the NodePool, with its status when Ready is %s", (ready, status) => {
    const conditions = ready ? [{ type: "Ready", status: ready }] : [];
    const { container } = render(
      <KarpenterCard nodePool={new NodePool({ ...nodePool, status: { conditions } } as never)} nodes={[node]} />,
    );

    const card = screen.getByRole("region", { name: "general" });
    expect(card.classList.contains("Card")).toBe(true);
    expect(container.querySelectorAll(".Card")).toHaveLength(1);
    // The element around the panel has the status, and the color that the left border of the panel inherits.
    expect(card.parentElement?.dataset.status).toBe(status);
    expect(card.parentElement?.style.getPropertyValue("--nodePoolStatusColor")).toBe(STATUS_BORDER_COLOR[status]);
  });

  it("says that the NodePool has no events, with a refresh and without the debug table", () => {
    render(<KarpenterCard nodePool={nodePool} nodes={[node]} />);

    fireEvent.click(screen.getByTitle("Toggle scaling event history"));

    expect(screen.getByText(/No events found for/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Refresh/ })).toBeTruthy();
    expect(screen.queryByText(/debug/i)).toBeNull();
  });

  it("tells events that could not be read from none, and from events that are still loading", () => {
    render(<KarpenterCard nodePool={nodePool} nodes={[node]} />);
    fireEvent.click(screen.getByTitle("Toggle scaling event history"));

    act(() => runInAction(() => (eventStore.loadErrors = [loadError(403), loadError(403)])));
    expect(screen.getByText("Could not read Events: access denied (403).")).toBeTruthy();
    expect(screen.queryByText(/No events found/)).toBeNull();
    expect(screen.getByRole("button", { name: /Refresh/ })).toBeTruthy();

    // A load that starts clears the errors, and the store stays loaded.
    act(() => runInAction(() => Object.assign(eventStore, { loadErrors: [], isLoading: true })));
    expect(screen.getByText(/Loading events/)).toBeTruthy();
  });

  it("says so above the events of the namespaces that could be read", () => {
    const event = { metadata: { uid: "e" }, reason: "Drifted", involvedObject: { kind: "NodePool", name: "general" } };
    runInAction(() => Object.assign(eventStore, { items: [event], loadErrors: [loadError(403)] }));
    render(<KarpenterCard nodePool={nodePool} nodes={[node]} />);
    fireEvent.click(screen.getByTitle("Toggle scaling event history"));

    expect(screen.getByText("Drifted")).toBeTruthy();
    expect(screen.getByText("Could not read some Events: access denied (403).")).toBeTruthy();
  });

  it("shows the memory in use against a limit with a decimal suffix", () => {
    const limited = new NodePool({
      ...nodePool,
      spec: { ...nodePool.spec, limits: { memory: "512G" } },
      status: { ...nodePool.status, resources: { memory: "59687568Ki" } },
    });
    render(<KarpenterCard nodePool={limited} nodes={[node]} />);

    // 512e9 bytes.
    expect(screen.getByText("56.9Gi / 476.8Gi")).toBeTruthy();
  });

  it("shows the kubelet version and the usage of each node against its allocatable", () => {
    const withInfo = {
      ...node,
      status: { ...node.status, nodeInfo: { kubeletVersion: "v1.33.5" }, allocatable: { cpu: "2", memory: "4Gi" } },
    } as unknown as Node;
    render(<NodesList nodes={[withInfo]} podCountMap={{}} />);

    expect(screen.getByText("v1.33.5")).toBeTruthy();
    expect(screen.getByText("0.50 / 2.00")).toBeTruthy();
    expect(screen.getByText("1.0Gi / 4.0Gi")).toBeTruthy();
  });
});
