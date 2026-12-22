import { describe, expect, it } from "vitest";
import { NodeClass } from "./nodeclass-v1";

describe("NodeClass (eks.amazonaws.com/v1)", () => {
  it("has the metadata of its CRD", () => {
    expect(NodeClass.kind).toBe("NodeClass");
    expect(NodeClass.namespaced).toBe(false);
    expect(NodeClass.apiBase).toBe("/apis/eks.amazonaws.com/v1/nodeclasses");
    expect(NodeClass.crd.apiVersions).toEqual(["eks.amazonaws.com/v1"]);
    expect(NodeClass.crd.plural).toBe("nodeclasses");
    expect(NodeClass.crd.singular).toBe("nodeclass");
  });

  it("has the title of its sidebar entry and its list page", () => {
    expect(NodeClass.crd.title).toBe("EKS Node Classes");
  });
});
