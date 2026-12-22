// Quantities of bytes in the units the host's Node details show them, `15.5GiB`, for `memory` and
// `ephemeral-storage`, with the quantity as written in its tooltip.

import { Common } from "@freelensapp/extensions";

import type { Quantity } from "../api/types";

const quantityPattern = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)([KMGTPE]i|[mkMGTPE])?$/;

/**
 * A quantity in bytes, `1Ki` as 1024; `NaN` when it is not a quantity. The host's `unitsToBytes` gives the size of the
 * suffix only: it takes a number anywhere in a text, so it reads `.5Gi` as 5 GiB, `-1Gi` as 1 GiB and `100n` as 100
 * bytes, and `1024Ei` as 1 byte.
 */
export function quantityToBytes(quantity: Quantity): number {
  const [, number, suffix = ""] = String(quantity).trim().match(quantityPattern) ?? [];
  // It rounds to whole bytes, `1m` to none.
  return Number(number) * (suffix === "m" ? 1e-3 : Common.Util.unitsToBytes(`1${suffix}`));
}

/** The resources whose quantities are bytes, which the host's Node details show in units. */
const byteResources = ["memory", "ephemeral-storage"];

/**
 * A quantity of a resource as the host's Node details show it: bytes of `memory` and `ephemeral-storage` in units,
 * less than one byte and any other resource as it was written; `undefined` without one.
 */
export function resourceQuantity(name: string, quantity: Quantity | undefined): string | undefined {
  if (quantity === undefined) return undefined;
  const written = String(quantity);
  if (!byteResources.includes(name)) return written;
  const bytes = quantityToBytes(quantity);
  return bytes >= 1 && Number.isFinite(bytes) ? Common.Util.bytesToUnits(bytes) : written;
}
