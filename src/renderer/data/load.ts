import { Renderer } from "@freelensapp/extensions";
import { when } from "mobx";
import { fetchControllerVersion, parseVersionFromCrd } from "./controller-version";
import {
  getAKSNodeClassStore,
  getCrdStore,
  getEC2NodeClassStore,
  getEKSNodeClassStore,
  getGCECustomMachineTypeStore,
  getGCENodeClassStore,
  getKarpenterEventStore,
  getNamespaceStore,
  getNodeClaimStore,
  getNodeOverlayStore,
  getNodePoolStore,
  getNodeStore,
  getPodStore,
  karpenterEventNamespaces,
} from "./stores";

// Loading of the dashboard's data: what the page starts when it is shown, and stops when it is left.

/** The CRD whose presence tells that Karpenter is installed. */
export const nodePoolCrdName = "nodepools.karpenter.sh";

type LoadableStore = Pick<
  Renderer.K8sApi.KubeObjectStore<Renderer.K8sApi.KubeObject>,
  "loadAll" | "subscribe" | "isLoaded" | "isLoading" | "loadErrors"
>;

/** Waits for `ms`, or less when the signal is aborted meanwhile. */
function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

export interface RetryOptions {
  /** How many times the load is tried. */
  attempts?: number;
  /** The wait before the second try, doubled before each further one. */
  delayMs?: number;
}

/** The answers of an API server that is not ready to list a kind yet, as right after its CRD was created. */
const RETRIED_STATUS_CODES = [429, 503];

const isRetried = (error: unknown) => {
  const code = Renderer.K8sApi.getStatusCode(error);
  return code !== undefined && RETRIED_STATUS_CODES.includes(code);
};

/** The stores whose last load of the extension failed, was aborted or has not ended yet. */
const unfinished = new WeakSet<object>();

/**
 * Whether the last load of the store succeeded, so that a view only has to subscribe to it.
 *
 * The host's `isLoaded` does not tell: it is also `true` after a load with `onLoadFailure` whose every list failed.
 * Neither does an empty `loadErrors`: a load clears it when it starts, and adds nothing to it when it is aborted, as
 * the first load of every view is under `React.StrictMode`.
 */
export function isStoreLoaded(store: LoadableStore): boolean {
  return store.isLoaded && !store.isLoading && store.loadErrors.length === 0 && !unfinished.has(store);
}

/**
 * Runs a load of a store until it succeeds, fails with an error that a further try does not help, or was tried often
 * enough, with a growing wait. Returns the errors of the last try, which is none for a load that was aborted.
 *
 * Only 429 and 503 are tried again, which the API server answers for a while after a CRD is created, when the page
 * loads the stores of the Karpenter kinds that have just appeared. A store with a list per namespace is tried again
 * when one of its lists failed so, whatever the others failed with.
 */
async function loadWithRetry(
  store: LoadableStore,
  signal: AbortSignal,
  load: () => Promise<readonly unknown[]>,
  { attempts = 5, delayMs = 2000 }: RetryOptions = {},
): Promise<readonly unknown[]> {
  unfinished.add(store);
  for (let attempt = 1; ; attempt++) {
    const errors = await load().catch((error: unknown) => [error]);
    if (signal.aborted) return [];
    if (errors.length === 0) unfinished.delete(store);
    if (!errors.some(isRetried) || attempt >= attempts) return errors;
    await wait(delayMs * 2 ** (attempt - 1), signal);
    if (signal.aborted) return [];
  }
}

/**
 * Loads what can be loaded of a store. The errors are those the store has in `loadErrors` until its next load, taken
 * from the callback, because a load that a newer one has replaced adds none there.
 */
const loadStore = (store: LoadableStore, signal: AbortSignal, namespaces?: string[], retry?: RetryOptions) =>
  loadWithRetry(
    store,
    signal,
    async () => {
      const errors: unknown[] = [];
      await store.loadAll({ namespaces, onLoadFailure: (error) => errors.push(error), reqInit: { signal } });
      return errors;
    },
    retry,
  );

/**
 * Loads a store and subscribes to it, unless the signal was aborted meanwhile. Returns the disposer of the
 * subscription, or `undefined` when there is none.
 *
 * A store that could not be loaded is subscribed to anyway, so that later changes still reach it; why it could not is
 * in its `loadErrors`, which the views show with `LoadErrors`.
 */
export async function loadAndSubscribe(
  store: LoadableStore | undefined,
  signal: AbortSignal,
  namespaces?: string[],
  retry?: RetryOptions,
): Promise<(() => void) | undefined> {
  if (!store) return undefined;
  // Reopening the page: the host keeps the store loaded, so subscribing is enough.
  if (namespaces || !isStoreLoaded(store)) await loadStore(store, signal, namespaces, retry);
  return signal.aborted ? undefined : store.subscribe();
}

/**
 * Whether the cluster has the NodePool CRD, or `undefined` when that could not be read.
 *
 * The CRDs are loaded without `onLoadFailure`, unlike every other store: the host registers the APIs of the custom
 * resources from the discovery of the cluster for a user who may not list the CRDs, but only while the `failedLoading`
 * of its CRD store is `true`, which a load with `onLoadFailure` sets to `false`. For the same reason a load of the host
 * that is under way is left to end, and nothing is loaded when the cluster serves the NodePools anyway.
 */
async function isKarpenterInstalled(signal: AbortSignal, retry?: RetryOptions): Promise<boolean | undefined> {
  if (getNodePoolStore()) return true;
  const store = getCrdStore();
  await when(() => !store.isLoading, { signal });
  if (!isStoreLoaded(store)) {
    const errors = await loadWithRetry(
      store,
      signal,
      async () => {
        // It resolves to the CRDs, or to nothing when it failed.
        if (await store.loadAll({ reqInit: { signal } })) return [];
        return store.loadErrors.length > 0 ? store.loadErrors : [new Error("The CRDs could not be listed")];
      },
      retry,
    );
    if (errors.length > 0) return getNodePoolStore() ? true : undefined;
  }
  return findNodePoolCrd() !== undefined;
}

const findNodePoolCrd = () => getCrdStore().items.find((crd) => crd.getName() === nodePoolCrdName);

export interface KarpenterData {
  /** The controller version, or "installed" when it is not found. */
  version: string;
  /** Stops every subscription the load started. */
  dispose(): void;
}

/**
 * Loads what the dashboard shows: the Karpenter kinds the cluster serves, nodes, the pods of every namespace and
 * the Karpenter events, each subscribed to; then the controller version. Resolves to "not-installed" when the cluster
 * has no NodePool CRD, and to "not-readable" when its CRDs could not be listed and it serves no NodePools.
 * `onStoresLoaded` is called once the Karpenter kinds and the nodes are loaded, so that the page shows them while the
 * pods, the events and the version still load.
 */
export async function loadKarpenterData(
  signal: AbortSignal,
  onStoresLoaded?: () => void,
  retry?: RetryOptions,
): Promise<KarpenterData | "not-installed" | "not-readable"> {
  const installed = await isKarpenterInstalled(signal, retry);
  if (!installed) return installed === false ? "not-installed" : "not-readable";

  const disposers: (() => void)[] = [];
  const keep = (disposer: (() => void) | undefined) => disposer && disposers.push(disposer);
  const dispose = () => disposers.splice(0).forEach((disposer) => disposer());

  const stores = [
    getNodePoolStore(),
    getNodeStore(),
    getNodeClaimStore(),
    getNodeOverlayStore(),
    getEC2NodeClassStore(),
    getEKSNodeClassStore(),
    getAKSNodeClassStore(),
    getGCENodeClassStore(),
    getGCECustomMachineTypeStore(),
  ];
  const loads = stores.map((store) => loadAndSubscribe(store, signal, undefined, retry));
  // The NodePools and the nodes are enough to show the page; a kind that is retried must not hold it back.
  await Promise.all(loads.slice(0, 2));
  if (!signal.aborted) onStoresLoaded?.();
  (await Promise.all(loads)).forEach(keep);

  // Pods are namespaced, and the host loads a namespaced store for all namespaces only when it is given every one
  // of them, so the namespaces come first. Without them, the pods are those of the namespaces the host knows.
  const namespaceStore = getNamespaceStore();
  const namespaceErrors = await loadStore(namespaceStore, signal, [], retry);
  const namespaces =
    namespaceErrors.length === 0 ? namespaceStore.items.map((namespace) => namespace.getName()) : undefined;
  keep(await loadAndSubscribe(getPodStore(), signal, namespaces, retry));

  keep(await loadAndSubscribe(getKarpenterEventStore(), signal, karpenterEventNamespaces, retry));

  const crd = findNodePoolCrd();
  const version = (await fetchControllerVersion()) ?? (crd && parseVersionFromCrd(crd)) ?? "installed";

  if (signal.aborted) {
    dispose();
  }

  return { version, dispose };
}
