// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NodeClass as EKSNodeClass } from "../../api/nodeclass/nodeclass-v1";
import { EKSNodeClassesPage } from "./eksnodeclasses-page";

import type { Renderer } from "@freelensapp/extensions";

const defaultClass = new EKSNodeClass({
  apiVersion: "eks.amazonaws.com/v1",
  kind: "NodeClass",
  metadata: {
    name: "default",
    uid: "1",
    resourceVersion: "1",
    selfLink: "/apis/eks.amazonaws.com/v1/nodeclasses/default",
  },
  spec: {
    role: "AutoModeNodeRole-lab",
    subnetSelectorTerms: [{ id: "subnet-0123456789abcdef1" }],
    securityGroupSelectorTerms: [{ id: "sg-0123456789abcdef0" }],
  },
  status: {
    conditions: [{ type: "Ready", status: "True", reason: "Ready", message: "", lastTransitionTime: "" }],
  },
});

// The host's API registry, which is observable, and the NodeClasses of its store.
const served = observable.box(false);

vi.mock("../../data/stores", () => ({
  getEKSNodeClassStore: () => (served.get() ? { items: [defaultClass] } : undefined),
}));

const extension = {} as Renderer.LensExtension;

beforeEach(() => {
  runInAction(() => served.set(true));
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("EKSNodeClassesPage", () => {
  it("lists the NodeClasses with the columns of kubectl get nodeclasses.eks.amazonaws.com -o wide", () => {
    render(<EKSNodeClassesPage extension={extension} />);

    expect(screen.getByRole("heading", { name: "EKS Node Classes" })).toBeTruthy();
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Name",
      "Role",
      "Ready",
      "Age",
    ]);
    expect(screen.getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
      "default",
      "AutoModeNodeRole-lab",
      "True",
      "age",
    ]);
  });

  it("follows the CRD as the host registers it and removes it", () => {
    runInAction(() => served.set(false));
    render(<EKSNodeClassesPage extension={extension} />);
    expect(screen.getByText("The cluster does not serve this resource.")).toBeTruthy();

    act(() => runInAction(() => served.set(true)));
    expect(screen.getByText("default")).toBeTruthy();
  });
});
