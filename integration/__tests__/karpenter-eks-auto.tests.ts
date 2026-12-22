/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// EKS Auto Mode, with the CRDs of a cluster: NodeClasses of eks.amazonaws.com,
// NodePools, NodeClaims and their events, without nodes. AWS runs Karpenter
// outside the cluster, so there is no controller Deployment, and installs no
// NodeOverlay CRD. The session disconnects the kind cluster, sets up the
// variant, connects the cluster again, so that the app reads the CRDs anew, and
// leaves the cluster disconnected; it does not depend on another test file
// having run.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  agePattern,
  appReady,
  clickAndExpectDetails,
  connectApp,
  disconnectKindCluster,
  eksNodeClassColumns,
  expectEmptyCells,
  expectInDetails,
  expectListRow,
  expectNoKindPageEntry,
  expectReadyColumnOnly,
  hostMetricsRequestPattern,
  installExtension,
  kindClusterName,
  nodeClaimColumns,
  nodePoolColumns,
  openDashboard,
  openKindCluster,
  openKindPage,
  openNodeDetails,
  openTab,
  setUpCluster,
  tearDownCluster,
} from "./extension-helpers";

import type { Frame } from "playwright";

import type { AppSession } from "./extension-helpers";

const variant = "eks-auto";

describe.skipIf(!(await appReady({ cluster: true })))("EKS Auto Mode", () => {
  let session: AppSession | undefined;
  let frame: Frame;

  beforeAll(
    async () => {
      session = await connectApp();
      await disconnectKindCluster(session);
      setUpCluster(variant);
      await installExtension(session);
      frame = await openKindCluster(session);
      await openDashboard(frame);
    },
    10 * 60 * 1000,
  );

  afterAll(
    async () => {
      let errors: string[] = [];

      try {
        // The errors first: the app refreshes the cluster while it disconnects,
        // and logs errors of its own when the refresh loses the race.
        errors = ((await session?.stopCollecting()) ?? []).filter((error) => !hostMetricsRequestPattern.test(error));

        // The cluster then: the app watches the CRDs, and would log errors for
        // CRDs deleted under it.
        if (session) {
          await disconnectKindCluster(session);
        }

        await session?.close();
      } finally {
        tearDownCluster(variant);
      }

      expect(errors).toEqual([]);
    },
    10 * 60 * 1000,
  );

  // The first view: it loads every store, and shows nothing when an effect
  // aborts its own second run under React.StrictMode.
  it("shows the Overview of the NodePools", async () => {
    // No Deployment, and no version in the CRDs. Without nodes, only
    // general-purpose has a card, for its NodeClaim still waiting for its node;
    // system and batch are folded as empty.
    await openTab(frame, "Overview", [
      "Karpenter installed",
      "general-purpose",
      "general-purpose-pend1",
      "+2 empty",
      /^Expire after:\s*336h$/,
    ]);
  });

  it("shows the Topology of the NodeClaims", async () => {
    await openTab(frame, "Topology", ["Node Pools", "Other (non-Karpenter)"]);
  });

  it("shows the node classes", async () => {
    // A card names its node class next to a link arrow. The NodeClass default
    // has the NodePools general-purpose and system only, and the volume size
    // that EKS sets; batch has an instance profile and kubelet settings, and
    // expires its nodes after 456h.
    await openTab(frame, "Node Classes", [
      "Node Classes",
      "NodeClass",
      /^default\b/,
      /^batch\b/,
      "2 NodePools",
      /^Role\s*AutoModeNodeRole-lab$/,
      /^Ephemeral Storage\s*80Gi$/,
      /^Instance Profile\s*AutoModeNodeInstanceProfile-lab$/,
      "Kubelet Config",
      "456h",
    ]);
  });

  it("shows the scaling decisions", async () => {
    // Karpenter writes the events of its cluster-scoped objects to the default
    // namespace, DisruptionBlocked and Unconsolidatable of EKS Auto Mode as
    // eks-auto-mode/compute.
    await openTab(frame, "Scaling Decisions", [
      "Scaling decisions",
      "10 / 10 karpenter events",
      "Launched",
      "NotLaunched",
      "DisruptionBlocked",
      "Unconsolidatable",
    ]);
  });

  it("opens the details of the objects it links to, and they stay open", async () => {
    // The row of the NodeClaim still waiting for its node, and the NodePool
    // and the NodeClass of its card. The sidebar link does not leave the tab
    // that is open, so the Overview is opened by its tab.
    await openTab(frame, "Overview", ["general-purpose-pend1"]);
    await clickAndExpectDetails(
      frame,
      frame.getByTitle("Click to open NodeClaim details").filter({ hasText: "general-purpose-pend1" }).first(),
      /^NodeClaim: general-purpose-pend1/,
    );
    await openTab(frame, "Overview", ["general-purpose-pend1"]);
    await clickAndExpectDetails(
      frame,
      frame.getByTitle("Open NodePool general-purpose").first(),
      /^NodePool: general-purpose/,
    );
    await openTab(frame, "Overview", ["general-purpose-pend1"]);
    await clickAndExpectDetails(frame, frame.getByTitle("Open NodeClass default").first(), /^NodeClass: default/);
    // The card of batch in the Node Classes tab.
    await openTab(frame, "Node Classes", [/^batch\b/]);
    await clickAndExpectDetails(
      frame,
      frame.getByTitle("Open NodeClass details").filter({ hasText: "batch" }).first(),
      /^NodeClass: batch/,
    );
  });

  it("lists the NodePools on their page, and shows the details of one", async () => {
    // The entry of the sidebar, and the columns of kubectl get nodepools -o
    // wide. The NodePools of EKS have no weight. batch is not Ready: its
    // NodeClass is not. Its budget, with a reason that only EKS Auto Mode has,
    // its requirement and why it is not Ready are in the details only.
    await openKindPage(frame, "nodepools", "Node Pools");

    await expectListRow(frame, nodePoolColumns, [
      "general-purpose",
      "default",
      "1",
      "0",
      "2",
      "3.7GiB",
      "True",
      agePattern,
    ]);
    const row = await expectListRow(frame, nodePoolColumns, ["batch", "batch", "0", "10", "0", "False", agePattern]);

    await clickAndExpectDetails(frame, row.getByText("batch", { exact: true }).first(), /^NodePool: batch/);
    await expectReadyColumnOnly(frame, "False");
    await expectInDetails(frame, [
      "False, UnhealthyDependents: NodeClassReady=False",
      "eks.amazonaws.com/instance-family In [c7a]",
      "0 nodes; NodeNotHealthy",
      "456h",
    ]);
  });

  it("lists the NodeClaims on their page, and shows the details of one", async () => {
    // The entry of the sidebar, and the columns of kubectl get nodeclaims -o
    // wide, with Status in place of Ready, without ImageID and ID, and Age
    // last. A node is named after its instance; general-purpose-pend1 has no
    // node yet: it is Claiming and has no Node. The capacity and allocatable
    // CPUs of general-purpose-6bbdq, and its requirements, the long list of its
    // instance types included, are in the details only.
    await openKindPage(frame, "nodeclaims", "Node Claims");

    const row = await expectListRow(frame, nodeClaimColumns, [
      "general-purpose-6bbdq",
      "c5a.large",
      "on-demand",
      "eu-central-1a",
      "i-0123456789abcdef0",
      "general-purpose",
      "default",
      "Ready",
      "False",
      agePattern,
    ]);

    const pending = await expectListRow(frame, nodeClaimColumns, [
      "general-purpose-pend1",
      "on-demand",
      "general-purpose",
      "default",
      "Claiming",
      "False",
      agePattern,
    ]);
    await expectEmptyCells(frame, pending, ["Type", "Zone", "Node"]);

    await clickAndExpectDetails(
      frame,
      row.getByText("general-purpose-6bbdq", { exact: true }).first(),
      /^NodeClaim: general-purpose-6bbdq/,
    );
    await expectReadyColumnOnly(frame, "True");
    await expectInDetails(frame, [
      "2 / 1780m",
      "eks.amazonaws.com/instance-generation Gte 5",
      /^node\.kubernetes\.io\/instance-type In \[c5\.large .* r7i\.4xlarge\]$/,
    ]);
  });

  it("lists the NodeClasses on their page, and shows the details of one", async () => {
    // The entry of the sidebar, and the columns of kubectl get nodeclasses
    // -o wide. batch has an instance profile, so its Role is empty. The
    // subnets, the security group and the instance profile that default
    // resolved to, and the NodePools that use it, are in the details only.
    await openKindPage(frame, "eksnodeclasses", "EKS Node Classes");

    const batch = await expectListRow(frame, eksNodeClassColumns, ["batch", "False", agePattern]);
    await expectEmptyCells(frame, batch, ["Role"]);
    const row = await expectListRow(frame, eksNodeClassColumns, [
      "default",
      "AutoModeNodeRole-lab",
      "True",
      agePattern,
    ]);

    await clickAndExpectDetails(frame, row.getByText("default", { exact: true }).first(), /^NodeClass: default/);
    await expectReadyColumnOnly(frame, "True");
    await expectInDetails(frame, [
      "id: subnet-0123456789abcdef2",
      "subnet-0123456789abcdef2 (eu-central-1b, euc1-az3)",
      "sg-0123456789abcdef0 (eks-cluster-sg-lab-123456789)",
      "eks-eu-central-1-lab-1234567890123456789",
      "size: 80Gi",
      "DefaultAllow",
      "Used By",
      "general-purpose",
      "system",
    ]);
  });

  it("opens the NodeClass of a NodePool on the EKS Node Classes page", async () => {
    await openKindPage(frame, "nodepools", "Node Pools");

    const row = await expectListRow(frame, nodePoolColumns, ["batch", "batch"]);

    await clickAndExpectDetails(frame, row.getByTitle("Open NodeClass batch"), /^NodeClass: batch/);
    // Why batch is not Ready, at the selector that found nothing, and its
    // settings are in its details only.
    await expectInDetails(frame, [
      "False, SubnetsNotFound: SubnetSelector did not match any Subnets",
      "tags: example.com/tier=batch",
      "cr-0123456789abcdef0 c7a.4xlarge in eu-central-1a (default, active, targeted match, owner 123456789012)",
      "http://proxy.example.com:3128",
      "vm.max_map_count: 262144",
      "hard: memory.available=5%",
      "512 x 2Mi",
      "lab-ca: 1 certificate",
    ]);
    // Under the details, the EKS Node Classes page.
    await frame
      .locator(".ItemListLayout")
      .getByText("EKS Node Classes", { exact: true })
      .first()
      .waitFor({ timeout: 60 * 1000 });
  });

  it("has no entry for the NodeOverlays, nor for the kinds of the other providers", async () => {
    // The cluster serves NodeClass of eks.amazonaws.com as its only node class,
    // and no NodeOverlay.
    await expectNoKindPageEntry(frame, "nodeoverlays", "nodepools");
    await expectNoKindPageEntry(frame, "ec2nodeclasses", "nodepools");
    await expectNoKindPageEntry(frame, "aksnodeclasses", "nodepools");
    await expectNoKindPageEntry(frame, "gcenodeclasses", "nodepools");
    await expectNoKindPageEntry(frame, "gcecustommachinetypes", "nodepools");
  });

  it("renders the details of a node Karpenter does not manage", async () => {
    await openNodeDetails(frame, `${kindClusterName}-control-plane`);
  });
});
