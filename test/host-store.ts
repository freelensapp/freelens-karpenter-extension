// A store as the host's `KubeObjectStore` loads: what a test of the loading, or of a view of what was loaded, needs.
import { observable, runInAction } from "mobx";
import { vi } from "vitest";

/**
 * The error of a list that failed, as `loadErrors` has it: its `cause` is what the request rejected with, a `Status`
 * for an answer with a code, else the error of the request.
 */
export function loadError(code?: number, message = code === undefined ? "Failed to fetch" : `answered ${code}`) {
  return new Error("Failed to load", {
    cause: code === undefined ? new TypeError(message) : { kind: "Status", code, message },
  });
}

interface LoadAllParams {
  namespaces?: string[];
  onLoadFailure?: (error: unknown) => void;
  reqInit?: { signal?: AbortSignal | null };
}

/**
 * `outcomes` has the errors of each load in turn, the last one also for every further load; none by default. As in the
 * host, a load clears `loadErrors` when it starts; with `onLoadFailure` a failed one leaves the store loaded, without
 * it `failedLoading`; an aborted one changes neither.
 */
export function hostStore<T = never>(apiBase = "/apis/test", items: T[] = [], outcomes: Error[][] = [[]]) {
  let call = 0;
  const dispose = vi.fn();
  const store = observable(
    {
      api: { apiBase },
      items,
      isLoaded: false,
      isLoading: false,
      failedLoading: false,
      loadErrors: [] as Error[],
      dispose,
      subscribe: vi.fn(() => dispose),
      loadAll: vi.fn(async ({ onLoadFailure, reqInit }: LoadAllParams = {}): Promise<T[] | undefined> => {
        const errors = outcomes[Math.min(call++, outcomes.length - 1)] ?? [];
        runInAction(() => Object.assign(store, { isLoading: true, loadErrors: [] }));
        await Promise.resolve();
        runInAction(() => (store.isLoading = false));
        if (reqInit?.signal?.aborted) return undefined;
        runInAction(() => (store.loadErrors = errors));
        if (errors.length > 0 && !onLoadFailure) {
          runInAction(() => Object.assign(store, { isLoaded: false, failedLoading: true }));
          return undefined;
        }
        errors.forEach((error) => onLoadFailure?.(error));
        runInAction(() => Object.assign(store, { isLoaded: true, failedLoading: false }));
        return store.items;
      }),
    },
    {},
    { deep: false },
  );
  return store;
}
