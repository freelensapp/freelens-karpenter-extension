// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hostStore, loadError } from "../../../test/host-store";
import { OverviewTab } from "./overview";

const pods = hostStore<object>("/api/v1/pods");
const nodeClaims = hostStore("/apis/karpenter.sh/v1/nodeclaims");
const others = hostStore();

vi.mock("../data/stores", () => ({
  getPodStore: () => pods,
  getNodeClaimStore: () => nodeClaims,
  getNamespaceStore: () => others,
  getNodePoolStore: () => others,
  getNodeStore: () => others,
  getNodeOverlayStore: () => undefined,
}));

afterEach(() => {
  cleanup();
  runInAction(() => {
    pods.items = [];
    [pods, nodeClaims].forEach((store) => (store.loadErrors = []));
  });
});

const overview = () => <OverviewTab nodePools={[]} nodes={[]} nodeClaims={[]} search="" setSearch={vi.fn()} />;

describe("OverviewTab", () => {
  it("says nothing of empty stores", () => {
    render(overview());

    expect(screen.queryByText(/Could not read/)).toBeNull();
  });

  it("says that the pods of some namespaces are left out of the counts, and that the NodeClaims were not read", () => {
    render(overview());
    act(() =>
      runInAction(() => {
        pods.items = [{}];
        pods.loadErrors = [loadError(403), loadError(403)];
        nodeClaims.loadErrors = [loadError(429)];
      }),
    );

    expect(
      screen.getByText("Could not read some Pods: access denied (403). The pod counts leave them out."),
    ).toBeTruthy();
    expect(screen.getByText("Could not read Node Claims: too many requests (429).")).toBeTruthy();
  });
});
