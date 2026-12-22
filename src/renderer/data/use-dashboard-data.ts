import { useEffect, useState } from "react";
import { type KarpenterData, loadKarpenterData } from "./load";
import {
  getAKSNodeClassStore,
  getEC2NodeClassStore,
  getEKSNodeClassStore,
  getGCECustomMachineTypeStore,
  getGCENodeClassStore,
  getNodeClaimStore,
  getNodeOverlayStore,
  getNodePoolStore,
} from "./stores";

export type DashboardData =
  | { status: "loading" }
  | { status: "not-installed" }
  /** The CRDs could not be listed, so it is not known whether Karpenter is installed. */
  | { status: "not-readable" }
  /** `version` is empty while the controller version is still loading. */
  | { status: "ready"; version: string };

interface Loaded {
  /** The API bases of the stores the load had. */
  storesKey: string;
  data: DashboardData;
}

// What the last load of this cluster frame found. The host's stores keep their objects while the page is not shown,
// so a page shown again renders them at once, and loads again in the background.
let lastLoaded: Loaded | undefined;

/**
 * The state of the dashboard's data, for an `observer` page.
 *
 * The page reads the served stores while it renders, so it renders again when the host registers or drops the
 * APIs of the Karpenter CRDs, which happens after the cluster frame has loaded them, often after a page restored
 * at start has rendered. The data is loaded again whenever that set of stores changes, and its subscriptions are
 * stopped when it changes again or the page is left.
 *
 * The page is loading only until the first load of a set of stores ends: shown again, it starts from what the last
 * load found while it loads again.
 */
export function useKarpenterDashboardData(): DashboardData {
  const storesKey = [
    getNodePoolStore(),
    getNodeClaimStore(),
    getNodeOverlayStore(),
    getEC2NodeClassStore(),
    getEKSNodeClassStore(),
    getAKSNodeClassStore(),
    getGCENodeClassStore(),
    getGCECustomMachineTypeStore(),
  ]
    .map((store) => store?.api.apiBase ?? "")
    .join(",");
  const [loaded, setLoaded] = useState<Loaded | undefined>(lastLoaded);

  useEffect(() => {
    const controller = new AbortController();
    let loadedData: KarpenterData | undefined;

    const done = (data: DashboardData) => {
      if (controller.signal.aborted) return;
      lastLoaded = { storesKey, data };
      setLoaded(lastLoaded);
    };

    // Ready once the stores are loaded; shown again, the version the last load found stays until the new one.
    loadKarpenterData(controller.signal, () => {
      if (lastLoaded?.storesKey !== storesKey || lastLoaded.data.status !== "ready") {
        done({ status: "ready", version: "" });
      }
    })
      .then((result) => {
        if (typeof result === "string") return done({ status: result });
        loadedData = result;
        done({ status: "ready", version: result.version });
      })
      .catch(() => done({ status: "not-readable" }));

    return () => {
      controller.abort();
      loadedData?.dispose();
    };
  }, [storesKey]);

  const current = [loaded, lastLoaded].find((candidate) => candidate?.storesKey === storesKey);
  return current?.data ?? { status: "loading" };
}
