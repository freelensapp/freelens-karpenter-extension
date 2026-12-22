import { describe, expect, it } from "vitest";
import { NodeClass as EKSNodeClass } from "../../api/nodeclass/nodeclass-v1";
import { eksNodeClassColumnValues, eksNodeClassSortValues } from "./eksnodeclass-columns";

import type { NodeClassSpec, NodeClassStatus } from "../../api/nodeclass/nodeclass-v1-types";

const nodeClass = (name: string, spec: Partial<NodeClassSpec> = {}, status?: NodeClassStatus) =>
  new EKSNodeClass({
    apiVersion: "eks.amazonaws.com/v1",
    kind: "NodeClass",
    metadata: { name, uid: name, resourceVersion: "1", selfLink: "" },
    spec: { subnetSelectorTerms: [], securityGroupSelectorTerms: [], ...spec },
    status,
  });

const lastTransitionTime = "2026-10-01T08:00:00Z";

// default and batch of the fixtures of the integration tests: batch found no subnet.
const ready = nodeClass(
  "default",
  { role: "AutoModeNodeRole-lab" },
  { conditions: [{ type: "Ready", status: "True", reason: "Ready", message: "", lastTransitionTime }] },
);
const notReady = nodeClass(
  "batch",
  { role: "AutoModeNodeRole-lab" },
  {
    conditions: [
      {
        type: "Ready",
        status: "False",
        reason: "UnhealthyDependents",
        message: "SubnetsReady=False",
        lastTransitionTime,
      },
    ],
  },
);

// A NodeClass with an instance profile instead of a role, not reconciled yet.
const withInstanceProfile = nodeClass("profile", { instanceProfile: "AutoModeNodeInstanceProfile" });

describe("eksNodeClassColumnValues", () => {
  it("has the value of the jsonPath of each column, as kubectl prints it", () => {
    expect(eksNodeClassColumnValues(ready)).toEqual({ ready: "True", role: "AutoModeNodeRole-lab" });
    expect(eksNodeClassColumnValues(notReady)).toEqual({ ready: "False", role: "AutoModeNodeRole-lab" });
  });

  it("has no value where a NodeClass has none: an instance profile is not a role", () => {
    expect(eksNodeClassColumnValues(withInstanceProfile)).toEqual({ ready: undefined, role: undefined });
  });
});

describe("eksNodeClassSortValues", () => {
  it("sorts the status of Ready True, False, Unknown, then none", () => {
    expect([ready, notReady, withInstanceProfile].map(eksNodeClassSortValues.ready)).toEqual([0, 1, 3]);
  });

  it("sorts the role by its name, a NodeClass without one first", () => {
    expect([ready, withInstanceProfile].map(eksNodeClassSortValues.role)).toEqual(["AutoModeNodeRole-lab", ""]);
  });
});
