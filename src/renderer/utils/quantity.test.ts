import { describe, expect, it } from "vitest";
import { quantityToBytes, resourceQuantity } from "./quantity";

describe("quantityToBytes", () => {
  it.each([
    ["1Ki", 1024],
    ["1Mi", 1024 ** 2],
    ["1Gi", 1024 ** 3],
    ["1Ti", 1024 ** 4],
    ["1Pi", 1024 ** 5],
    ["1Ei", 1024 ** 6],
    ["1k", 1e3],
    ["1M", 1e6],
    ["1G", 1e9],
    ["1T", 1e12],
    ["1P", 1e15],
    ["1E", 1e18],
    ["1500m", 1.5],
    ["1.5e3", 1500],
    ["1E3", 1000],
    ["1024", 1024],
    [4096, 4096],
    ["0", 0],
    ["0Ki", 0],
    // The host's `unitsToBytes` misreads these when it gets the whole text.
    [".5Gi", 512 * 1024 ** 2],
    ["-1Gi", -(1024 ** 3)],
    ["1024Ei", 1024 ** 7],
  ])("reads %s as %d bytes", (quantity, bytes) => {
    expect(quantityToBytes(quantity)).toBe(bytes);
  });

  it.each(["", "lots", "1Gib", "100n", "5 Gi"])("has no number for %j", (text) => {
    expect(quantityToBytes(text)).toBeNaN();
  });
});

describe("resourceQuantity", () => {
  it.each([
    ["59687568Ki", "56.9GiB"],
    ["512Mi", "512.0MiB"],
    ["256Gi", "256.0GiB"],
    ["1Ti", "1.0TiB"],
    ["1Pi", "1.0PiB"],
    ["1Ei", "1.0EiB"],
    ["1024Ei", "1024.0EiB"],
    ["1k", "1000.0B"],
    ["512M", "488.3MiB"],
    ["100G", "93.1GiB"],
    ["1T", "931.3GiB"],
    ["1P", "909.5TiB"],
    ["1E", "888.2PiB"],
    ["128974848000m", "123.0MiB"],
    ["1.5e3", "1.5KiB"],
    ["17179869184", "16.0GiB"],
    [17179869184, "16.0GiB"],
    [".5Gi", "512.0MiB"],
  ])("shows memory and ephemeral storage of %s as %s", (quantity, shown) => {
    expect(resourceQuantity("memory", quantity)).toBe(shown);
    expect(resourceQuantity("ephemeral-storage", quantity)).toBe(shown);
  });

  it.each(["0", "0Ki", "500m", "-1Gi", "", "lots", "1Gib", "100n"])("shows memory of %j as it was written", (text) => {
    expect(resourceQuantity("memory", text)).toBe(text);
  });

  it("shows a zero written as a number, and nothing without a quantity", () => {
    expect(resourceQuantity("memory", 0)).toBe("0");
    expect(resourceQuantity("memory", undefined)).toBeUndefined();
  });

  it("shows any other resource as it was written", () => {
    expect(resourceQuantity("cpu", "7920m")).toBe("7920m");
    expect(resourceQuantity("pods", 110)).toBe("110");
  });
});
