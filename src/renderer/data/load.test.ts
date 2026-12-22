import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hostStore, loadError } from "../../../test/host-store";
import { isStoreLoaded, loadAndSubscribe, loadKarpenterData } from "./load";

const fast = { delayMs: 1 };
const signal = () => new AbortController().signal;

describe("loadAndSubscribe", () => {
  it("loads the store for the namespaces with the signal, then subscribes", async () => {
    const s = hostStore();
    const controller = new AbortController();
    const dispose = await loadAndSubscribe(s, controller.signal, ["default"]);

    expect(s.loadAll).toHaveBeenCalledWith(
      expect.objectContaining({ namespaces: ["default"], reqInit: { signal: controller.signal } }),
    );
    expect(s.subscribe).toHaveBeenCalledTimes(1);
    expect(dispose).toBeTypeOf("function");
  });

  it("only subscribes to a store the host has already loaded", async () => {
    const s = hostStore();
    await s.loadAll();
    s.loadAll.mockClear();

    expect(await loadAndSubscribe(s, signal())).toBeTypeOf("function");
    expect(s.loadAll).not.toHaveBeenCalled();
    expect(s.subscribe).toHaveBeenCalledTimes(1);
  });

  it.each([429, 503])("tries a load that failed with %i again, then subscribes", async (code) => {
    const s = hostStore("/apis/test", [], [[loadError(code)], [loadError(code)], []]);

    expect(await loadAndSubscribe(s, signal(), undefined, fast)).toBeTypeOf("function");
    expect(s.loadAll).toHaveBeenCalledTimes(3);
    expect(s.subscribe).toHaveBeenCalledTimes(1);
    expect(isStoreLoaded(s)).toBe(true);
  });

  it.each([
    ["403", loadError(403)],
    ["404", loadError(404)],
    ["500", loadError(500)],
    ["an error without a status code", loadError()],
  ])("tries a load that failed with %s once, and subscribes all the same", async (_, error) => {
    const s = hostStore("/apis/test", [], [[error]]);

    expect(await loadAndSubscribe(s, signal(), undefined, fast)).toBeTypeOf("function");
    expect(s.loadAll).toHaveBeenCalledTimes(1);
    expect(s.subscribe).toHaveBeenCalledTimes(1);
  });

  it("tries again when the list of one namespace failed with 429 and that of another with 403", async () => {
    const denied = loadError(403);
    const s = hostStore("/apis/test", [], [[denied, loadError(429)], [denied]]);

    await loadAndSubscribe(s, signal(), ["a", "b", "c"], fast);
    expect(s.loadAll).toHaveBeenCalledTimes(2);
    expect(s.loadErrors).toEqual([denied]);
  });

  it("does not try again when some namespaces failed with 403 only", async () => {
    const s = hostStore("/apis/test", [], [[loadError(403), loadError(403)]]);

    await loadAndSubscribe(s, signal(), ["a", "b", "c"], fast);
    expect(s.loadAll).toHaveBeenCalledTimes(1);
  });

  it("subscribes anyway after the last try", async () => {
    const s = hostStore("/apis/test", [], [[loadError(429)]]);

    await loadAndSubscribe(s, signal(), undefined, { attempts: 3, delayMs: 1 });
    expect(s.loadAll).toHaveBeenCalledTimes(3);
    expect(s.subscribe).toHaveBeenCalledTimes(1);
  });

  it("stops trying when the signal is aborted during the wait", async () => {
    const controller = new AbortController();
    const s = hostStore("/apis/test", [], [[loadError(429)]]);
    const loading = loadAndSubscribe(s, controller.signal, undefined, { delayMs: 60_000 });
    await vi.waitFor(() => expect(s.loadErrors).toHaveLength(1));
    controller.abort();

    expect(await loading).toBeUndefined();
    expect(s.loadAll).toHaveBeenCalledTimes(1);
    expect(s.subscribe).not.toHaveBeenCalled();
  });

  it("does not subscribe when the signal was aborted while loading", async () => {
    const controller = new AbortController();
    const s = hostStore();
    const loading = loadAndSubscribe(s, controller.signal);
    controller.abort();

    expect(await loading).toBeUndefined();
    expect(s.subscribe).not.toHaveBeenCalled();
  });

  it("loads a store again whose last load failed, although the host calls it loaded", async () => {
    const s = hostStore("/apis/test", [], [[loadError(403)], []]);
    await loadAndSubscribe(s, signal());
    expect(s.isLoaded).toBe(true);
    expect(isStoreLoaded(s)).toBe(false);

    await loadAndSubscribe(s, signal());
    expect(s.loadAll).toHaveBeenCalledTimes(2);
    expect(isStoreLoaded(s)).toBe(true);
  });

  // As React.StrictMode does when a view opens again: the aborted load has cleared the errors of the one before it.
  it("loads a store again whose failed load was followed by an aborted one", async () => {
    const s = hostStore("/apis/test", [], [[loadError(403)]]);
    await loadAndSubscribe(s, signal());

    const controller = new AbortController();
    const aborted = loadAndSubscribe(s, controller.signal);
    controller.abort();
    const loading = loadAndSubscribe(s, signal());
    await Promise.all([aborted, loading]);

    expect(s.loadAll).toHaveBeenCalledTimes(3);
    expect(s.loadErrors).toHaveLength(1);

    const again = new AbortController();
    const abortedAgain = loadAndSubscribe(s, again.signal);
    again.abort();
    await abortedAgain;
    expect(s.loadErrors).toHaveLength(0);
    expect(s.isLoaded).toBe(true);
    expect(isStoreLoaded(s)).toBe(false);
  });

  it("does nothing for a store the cluster does not serve", async () => {
    expect(await loadAndSubscribe(undefined, signal())).toBeUndefined();
  });
});

type Store = ReturnType<typeof hostStore<object>>;

const stores: Record<"crds" | "nodes" | "namespaces" | "pods" | "events", Store> & { nodePools?: Store } = {} as never;

vi.mock("./stores", () => ({
  getCrdStore: () => stores.crds,
  getNodePoolStore: () => stores.nodePools,
  getNodeStore: () => stores.nodes,
  getNamespaceStore: () => stores.namespaces,
  getPodStore: () => stores.pods,
  getKarpenterEventStore: () => stores.events,
  getNodeClaimStore: () => undefined,
  getNodeOverlayStore: () => undefined,
  getEC2NodeClassStore: () => undefined,
  getEKSNodeClassStore: () => undefined,
  getAKSNodeClassStore: () => undefined,
  getGCENodeClassStore: () => undefined,
  getGCECustomMachineTypeStore: () => undefined,
  karpenterEventNamespaces: ["default", "karpenter"],
}));

vi.mock("./controller-version", () => ({
  fetchControllerVersion: async () => null,
  parseVersionFromCrd: () => "1.15.0",
}));

const named = (name: string) => ({ getName: () => name });
const nodePoolCrd = named("nodepools.karpenter.sh");

beforeEach(() => {
  Object.assign(stores, {
    crds: hostStore("/apis/crds", [nodePoolCrd]),
    nodePools: hostStore("/apis/nodepools"),
    nodes: hostStore("/api/v1/nodes"),
    namespaces: hostStore("/api/v1/namespaces", [named("a"), named("b")]),
    pods: hostStore("/api/v1/pods"),
    events: hostStore("/api/v1/events"),
  });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("loadKarpenterData", () => {
  it("loads the pods of every namespace and the events, and stops every subscription", async () => {
    await stores.crds.loadAll();
    const data = await loadKarpenterData(signal());

    if (typeof data === "string") throw new Error(data);
    expect(data.version).toBe("1.15.0");
    expect(stores.pods.loadAll).toHaveBeenCalledWith(expect.objectContaining({ namespaces: ["a", "b"] }));
    expect(stores.events.loadAll).toHaveBeenCalledWith(
      expect.objectContaining({ namespaces: ["default", "karpenter"] }),
    );

    data.dispose();
    for (const store of [stores.nodePools, stores.nodes, stores.pods, stores.events]) {
      expect(store?.dispose).toHaveBeenCalledTimes(1);
    }
  });

  it("is not installed when the CRDs were listed without the one of the NodePools", async () => {
    stores.nodePools = undefined;
    stores.crds = hostStore("/apis/crds", [named("others.example.com")]);

    expect(await loadKarpenterData(signal())).toBe("not-installed");
  });

  it.each([
    ["403", loadError(403), 1],
    ["503, after every try", loadError(503), 5],
    ["an error without a status code", loadError(), 1],
  ])("is not readable when the list of the CRDs fails with %s", async (_, error, tries) => {
    stores.nodePools = undefined;
    stores.crds = hostStore("/apis/crds", [], [[error]]);

    expect(await loadKarpenterData(signal(), undefined, fast)).toBe("not-readable");
    expect(stores.crds.loadAll).toHaveBeenCalledTimes(tries);
  });

  // The host serves the custom resources from the discovery of the cluster while `failedLoading` is true.
  it("lists the CRDs without onLoadFailure, and leaves the store of the host failed", async () => {
    stores.nodePools = undefined;
    stores.crds = hostStore("/apis/crds", [], [[loadError(403)]]);
    await loadKarpenterData(signal());

    expect(stores.crds.loadAll.mock.calls[0]?.[0]).not.toHaveProperty("onLoadFailure");
    expect(stores.crds.failedLoading).toBe(true);
  });

  it("loads the dashboard of NodePools that are served without the CRDs, and does not list the CRDs again", async () => {
    stores.crds = hostStore("/apis/crds", [], [[loadError(403)]]);
    await stores.crds.loadAll();
    const data = await loadKarpenterData(signal());

    expect(data).toMatchObject({ version: "installed" });
    expect(stores.crds.loadAll).toHaveBeenCalledTimes(1);
    expect(stores.crds.failedLoading).toBe(true);
  });

  it("loads the dashboard when the failed list of the CRDs has the host serve the NodePools", async () => {
    const nodePools = stores.nodePools;
    stores.nodePools = undefined;
    stores.crds = hostStore("/apis/crds", [], [[loadError(403)]]);
    const { loadAll } = stores.crds;
    runInAction(() => {
      stores.crds.loadAll = vi.fn(async (params) => {
        const result = await loadAll(params);
        stores.nodePools = nodePools;
        return result;
      });
    });

    expect(await loadKarpenterData(signal())).toMatchObject({ version: "installed" });
  });

  it("waits for a load of the CRDs that the host has started", async () => {
    stores.nodePools = undefined;
    const hostLoad = stores.crds.loadAll();
    const loading = loadKarpenterData(signal());
    await hostLoad;
    await loading;

    expect(stores.crds.loadAll).toHaveBeenCalledTimes(1);
  });

  it("loads the pods of the namespaces the host knows when the namespaces cannot be listed", async () => {
    stores.namespaces = hostStore("/api/v1/namespaces", [], [[loadError(403)]]);
    await loadKarpenterData(signal());

    expect(stores.pods.loadAll).toHaveBeenCalledWith(expect.objectContaining({ namespaces: undefined }));
  });

  it("subscribes to nothing when it is aborted", async () => {
    const controller = new AbortController();
    const loading = loadKarpenterData(controller.signal);
    controller.abort();
    await loading;

    for (const store of [stores.nodePools, stores.nodes, stores.pods, stores.events]) {
      expect(store?.subscribe).not.toHaveBeenCalled();
    }
  });
});
