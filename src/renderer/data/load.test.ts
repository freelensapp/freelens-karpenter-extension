import { describe, expect, it, vi } from "vitest";
import { hostStore, loadError } from "../../../test/host-store";
import { isStoreLoaded, loadAndSubscribe } from "./load";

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
