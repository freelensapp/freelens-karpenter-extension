// @vitest-environment jsdom

import { cleanup, render, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { hostStore, loadError } from "../../../test/host-store";
import { useSubscribedStores } from "./use-subscribed-stores";

const loadedStore = async (apiBase: string) => {
  const store = hostStore(apiBase);
  await store.loadAll();
  store.loadAll.mockClear();
  return store;
};

type TestStore = ReturnType<typeof hostStore>;

function Probe({ stores }: { stores: (TestStore | undefined)[] }) {
  useSubscribedStores(stores as Parameters<typeof useSubscribedStores>[0]);
  return null;
}

afterEach(cleanup);

describe("useSubscribedStores", () => {
  it("loads a store that is not loaded, subscribes to every one, and stops when the view goes", async () => {
    const loaded = await loadedStore("/apis/a");
    const notLoaded = hostStore("/apis/b");

    const { unmount } = render(<Probe stores={[loaded, undefined, notLoaded]} />);

    await waitFor(() => expect(notLoaded.subscribe).toHaveBeenCalledTimes(1));
    expect(loaded.loadAll).not.toHaveBeenCalled();
    expect(loaded.subscribe).toHaveBeenCalledTimes(1);
    expect(notLoaded.loadAll).toHaveBeenCalledTimes(1);

    unmount();

    expect(loaded.dispose).toHaveBeenCalledTimes(1);
    expect(notLoaded.dispose).toHaveBeenCalledTimes(1);
  });

  it("keeps one subscription under React.StrictMode, which runs the effect twice", async () => {
    const loaded = await loadedStore("/apis/a");

    const { unmount } = render(
      <StrictMode>
        <Probe stores={[loaded]} />
      </StrictMode>,
    );

    await waitFor(() => expect(loaded.subscribe).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(loaded.dispose).toHaveBeenCalledTimes(1));

    unmount();

    expect(loaded.dispose).toHaveBeenCalledTimes(2);
  });

  it("loads a store whose last load failed again when a view opens, also under React.StrictMode", async () => {
    const denied = hostStore("/apis/a", [], [[loadError(403)]]);
    const view = () => (
      <StrictMode>
        <Probe stores={[denied]} />
      </StrictMode>
    );

    render(view()).unmount();
    await waitFor(() => expect(denied.isLoading).toBe(false));
    denied.loadAll.mockClear();
    denied.subscribe.mockClear();

    render(view());
    // The first load is that of the effect StrictMode cleans up; the second one must not take the store for loaded.
    await waitFor(() => expect(denied.subscribe).toHaveBeenCalledTimes(1));
    expect(denied.loadAll).toHaveBeenCalledTimes(2);
    expect(denied.loadErrors).toHaveLength(1);
  });
});
