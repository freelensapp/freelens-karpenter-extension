// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, describe, expect, it } from "vitest";
import { hostStore, loadError } from "../../../../test/host-store";
import { LoadErrors } from "./LoadErrors";

afterEach(cleanup);

describe("LoadErrors", () => {
  it("follows the errors of the stores, and shows its children only without any", () => {
    const pods = hostStore("/api/v1/pods");
    const nodes = hostStore("/api/v1/nodes");
    render(
      <LoadErrors
        sources={[
          { kind: "Pods", store: pods },
          { kind: "Nodes", store: nodes },
          { kind: "Node Pools", store: undefined },
        ]}
      >
        None
      </LoadErrors>,
    );
    expect(screen.getByText("None")).toBeTruthy();

    act(() =>
      runInAction(() => {
        pods.loadErrors = [loadError(403, 'forbidden in "a"'), loadError(403, 'forbidden in "b"')];
        nodes.loadErrors = [loadError()];
      }),
    );
    expect(screen.queryByText("None")).toBeNull();
    expect(screen.getByText("Could not read Pods: access denied (403).").title).toBe(
      'forbidden in "a"\nforbidden in "b"',
    );
    expect(screen.getByText("Could not read Nodes: Failed to fetch.")).toBeTruthy();

    act(() =>
      runInAction(() => {
        pods.loadErrors = [];
        nodes.loadErrors = [];
      }),
    );
    expect(screen.getByText("None")).toBeTruthy();
  });
});
