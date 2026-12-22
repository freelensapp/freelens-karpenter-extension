/**
 * Texts for a store that could not be loaded, or only in part, from its `loadErrors`. The store is read while an
 * `observer` renders, as `loadErrors` is observable and replaced by every load.
 */

import { Renderer } from "@freelensapp/extensions";

type LoadErrorsStore = Pick<Renderer.K8sApi.KubeObjectStore<Renderer.K8sApi.KubeObject>, "loadErrors"> & {
  items: readonly unknown[];
};

export interface LoadErrorsSource {
  /** What the store has, in the plural, such as "Node Pools". */
  kind: string;
  /** The store, or `undefined` when the cluster does not serve the kind. */
  store: LoadErrorsStore | undefined;
  /** What a missing object means for the view, as a sentence. */
  effect?: string;
}

const REASONS: Record<number, string> = {
  401: "not authorized",
  403: "access denied",
  404: "not served",
  429: "too many requests",
  503: "service unavailable",
};

/** The message of a failed request: of the innermost cause, which is what the request rejected with. */
export function loadErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.cause === undefined ? error.message : loadErrorMessage(error.cause);
  if (typeof error === "string") return error;
  // The `Status` of a GET answered 403.
  if (typeof error === "object" && error !== null && "message" in error) return String(error.message);
  return String(error);
}

/** Why a request failed, in a few words: by its status code, or the message of an error without one. */
export function loadErrorReason(error: unknown): string {
  const code = Renderer.K8sApi.getStatusCode(error);
  if (code === undefined) return loadErrorMessage(error);
  return `${REASONS[code] ?? "error"} (${code})`;
}

/** Whether the store could not be loaded, or only in part: what it does not have may be there all the same. */
export const hasLoadErrors = (store: LoadErrorsStore | undefined): boolean =>
  store !== undefined && store.loadErrors.length > 0;

/**
 * What could not be read and why, such as "Could not read some Pods: access denied (403).", or `undefined` when the
 * last load succeeded. "Some" when the store has objects: those of the namespaces that could be read.
 */
export function loadErrorsText({ kind, store, effect }: LoadErrorsSource): string | undefined {
  if (!store || !hasLoadErrors(store)) return undefined;
  const reasons = [...new Set(store.loadErrors.map(loadErrorReason))].join(", ");
  return [`Could not read ${store.items.length > 0 ? "some " : ""}${kind}: ${reasons}.`, effect]
    .filter(Boolean)
    .join(" ");
}
