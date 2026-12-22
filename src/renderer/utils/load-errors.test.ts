import { describe, expect, it } from "vitest";
import { loadError } from "../../../test/host-store";
import { hasLoadErrors, loadErrorMessage, loadErrorReason, loadErrorsText } from "./load-errors";

describe("loadErrorMessage", () => {
  it("is the message of what the request rejected with", () => {
    expect(loadErrorMessage(loadError(403, "pods is forbidden"))).toBe("pods is forbidden");
    expect(loadErrorMessage(loadError())).toBe("Failed to fetch");
    expect(loadErrorMessage(new Error("outer", { cause: "a text" }))).toBe("a text");
    expect(loadErrorMessage(new Error("without a cause"))).toBe("without a cause");
  });
});

describe("loadErrorReason", () => {
  it.each([
    [401, "not authorized (401)"],
    [403, "access denied (403)"],
    [404, "not served (404)"],
    [429, "too many requests (429)"],
    [503, "service unavailable (503)"],
    [500, "error (500)"],
  ])("names the status code %i", (code, reason) => {
    expect(loadErrorReason(loadError(code))).toBe(reason);
  });

  it("is the message of an error without a status code", () => {
    expect(loadErrorReason(loadError())).toBe("Failed to fetch");
  });
});

describe("loadErrorsText", () => {
  it("is nothing for a store whose last load succeeded, or that the cluster does not serve", () => {
    expect(loadErrorsText({ kind: "Pods", store: { items: [], loadErrors: [] } })).toBeUndefined();
    expect(loadErrorsText({ kind: "Pods", store: undefined })).toBeUndefined();
    expect(hasLoadErrors(undefined)).toBe(false);
  });

  it("names the kind, each reason once, and what it means for the view", () => {
    const store = { items: [], loadErrors: [loadError(403), loadError(403), loadError(429)] };

    expect(loadErrorsText({ kind: "Pods", store, effect: "The pod counts leave them out." })).toBe(
      "Could not read Pods: access denied (403), too many requests (429). The pod counts leave them out.",
    );
  });

  it("says some when the store has the objects of other namespaces", () => {
    expect(loadErrorsText({ kind: "Pods", store: { items: [{}], loadErrors: [loadError(403)] } })).toBe(
      "Could not read some Pods: access denied (403).",
    );
  });
});
