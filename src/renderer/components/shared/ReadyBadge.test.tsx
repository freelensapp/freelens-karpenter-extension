// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ReadyBadge } from "./ReadyBadge";

afterEach(cleanup);

describe("ReadyBadge", () => {
  it.each([
    ["True", "True"],
    ["False", "False"],
    ["Unknown", "-"],
    [undefined, "-"],
  ])("shows the status %s of the Ready condition as %s", (value, text) => {
    expect(render(<ReadyBadge value={value} />).container.textContent).toBe(text);
  });
});
