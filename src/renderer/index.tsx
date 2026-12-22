/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { Renderer } from "@freelensapp/extensions";
import { computed } from "mobx";
import { AKSNodeClass as AKSNodeClassV1alpha2 } from "./api/aksnodeclass/aksnodeclass-v1alpha2";
import { AKSNodeClass as AKSNodeClassV1beta1 } from "./api/aksnodeclass/aksnodeclass-v1beta1";
import { EC2NodeClass } from "./api/ec2nodeclass/ec2nodeclass-v1";
import { GCECustomMachineType } from "./api/gcecustommachinetype/gcecustommachinetype-v1alpha1";
import { GCENodeClass } from "./api/gcenodeclass/gcenodeclass-v1alpha1";
import { NodeClaim } from "./api/nodeclaim/nodeclaim-v1";
import { NodeClass as EKSNodeClass } from "./api/nodeclass/nodeclass-v1";
import { NodeOverlay } from "./api/nodeoverlay/nodeoverlay-v1alpha1";
import { NodePool } from "./api/nodepool/nodepool-v1";
import { withDetailsErrorBoundary, withPageErrorBoundary } from "./components/error-boundary";
import { customResources } from "./custom-resources";
import {
  getAKSNodeClassStore,
  getEC2NodeClassStore,
  getEKSNodeClassStore,
  getGCECustomMachineTypeStore,
  getGCENodeClassStore,
  getNodeClaimStore,
  getNodeOverlayStore,
  getNodePoolStore,
} from "./data/stores";
import { AKSNodeClassDetails } from "./details/aksnodeclass-details";
import { EC2NodeClassDetails } from "./details/ec2nodeclass-details";
import { EKSNodeClassDetails } from "./details/eksnodeclass-details";
import { GCECustomMachineTypeDetails } from "./details/gcecustommachinetype-details";
import { GCENodeClassDetails } from "./details/gcenodeclass-details";
import { NodeKarpenterDetails } from "./details/node-karpenter-details";
import { NodeClaimDetails } from "./details/nodeclaim-details";
import { NodeOverlayDetails } from "./details/nodeoverlay-details";
import { NodePoolDetails } from "./details/nodepool-details";
// must be `?raw` as we need SVG element
import svgIconLogo from "./icons/karpenter.svg?raw";
import { AKSNodeClassesPage } from "./pages/aksnodeclasses/aksnodeclasses-page";
import { KarpenterDashboard } from "./pages/dashboard";
import { EC2NodeClassesPage } from "./pages/ec2nodeclasses/ec2nodeclasses-page";
import { EKSNodeClassesPage } from "./pages/eksnodeclasses/eksnodeclasses-page";
import { GCECustomMachineTypesPage } from "./pages/gcecustommachinetypes/gcecustommachinetypes-page";
import { GCENodeClassesPage } from "./pages/gcenodeclasses/gcenodeclasses-page";
import { NodeClaimsPage } from "./pages/nodeclaims/nodeclaims-page";
import { NodeOverlaysPage } from "./pages/nodeoverlays/nodeoverlays-page";
import { NodePoolsPage } from "./pages/nodepools/nodepools-page";
import { pageId } from "./pages/routes";

const {
  Component: { Icon },
} = Renderer;

export function KarpenterIcon(props: Renderer.Component.IconProps) {
  return <Icon {...props} svg={svgIconLogo} />;
}

// The pages render inside an error boundary, so that an error they throw stays in the page instead of replacing the
// main area of the cluster with the host's error.
export default class KarpenterExtensionRenderer extends Renderer.LensExtension {
  customResources = customResources;

  clusterPages: Renderer.LensExtension["clusterPages"] = [
    {
      id: pageId.overview,
      components: {
        Page: () => <KarpenterDashboard extension={this} />,
      },
    },
    {
      id: pageId.nodePools,
      components: {
        Page: () => <NodePoolsPage extension={this} />,
      },
    },
    {
      id: pageId.nodeClaims,
      components: {
        Page: () => <NodeClaimsPage extension={this} />,
      },
    },
    {
      id: pageId.nodeOverlays,
      components: {
        Page: () => <NodeOverlaysPage extension={this} />,
      },
    },
    {
      id: pageId.ec2NodeClasses,
      components: {
        Page: () => <EC2NodeClassesPage extension={this} />,
      },
    },
    {
      id: pageId.eksNodeClasses,
      components: {
        Page: () => <EKSNodeClassesPage extension={this} />,
      },
    },
    {
      id: pageId.aksNodeClasses,
      components: {
        Page: () => <AKSNodeClassesPage extension={this} />,
      },
    },
    {
      id: pageId.gceNodeClasses,
      components: {
        Page: () => <GCENodeClassesPage extension={this} />,
      },
    },
    {
      id: pageId.gceCustomMachineTypes,
      components: {
        Page: () => <GCECustomMachineTypesPage extension={this} />,
      },
    },
  ].map((registration) => withPageErrorBoundary(this, registration));

  // The details of the kinds, one registration for every modeled version, and the Karpenter section of the host's
  // Node details. Each comes after the host's own: for a kind, its printer columns and conditions.
  kubeObjectDetailItems: Renderer.LensExtension["kubeObjectDetailItems"] = [
    Renderer.K8sApi.detailsFor(NodePool, { priority: 10, Details: NodePoolDetails }),
    Renderer.K8sApi.detailsFor(NodeClaim, { priority: 10, Details: NodeClaimDetails }),
    Renderer.K8sApi.detailsFor(NodeOverlay, { priority: 10, Details: NodeOverlayDetails }),
    Renderer.K8sApi.detailsFor(EC2NodeClass, { priority: 10, Details: EC2NodeClassDetails }),
    Renderer.K8sApi.detailsFor(EKSNodeClass, { priority: 10, Details: EKSNodeClassDetails }),
    Renderer.K8sApi.detailsFor(AKSNodeClassV1beta1, { priority: 10, Details: AKSNodeClassDetails }),
    Renderer.K8sApi.detailsFor(AKSNodeClassV1alpha2, { priority: 10, Details: AKSNodeClassDetails }),
    Renderer.K8sApi.detailsFor(GCENodeClass, { priority: 10, Details: GCENodeClassDetails }),
    Renderer.K8sApi.detailsFor(GCECustomMachineType, { priority: 10, Details: GCECustomMachineTypeDetails }),
    Renderer.K8sApi.detailsFor(Renderer.K8sApi.Node, { Details: NodeKarpenterDetails }),
  ].map((registration) => withDetailsErrorBoundary(this, registration));

  // "Karpenter" has no page of its own: it opens and closes its entries, one level, with no group. The Overview is
  // always there, also to say that Karpenter is not installed; the page of a kind only while the cluster serves it.
  // `getServedStore` reads the host's observable API registry, so an entry comes and goes with its CRD.
  clusterPageMenus: Renderer.LensExtension["clusterPageMenus"] = [
    {
      id: "karpenter",
      title: "Karpenter",
      components: {
        Icon: KarpenterIcon,
      },
    },
    {
      id: pageId.overview,
      parentId: "karpenter",
      title: "Overview",
      target: { pageId: pageId.overview },
      components: {},
    },
    {
      id: pageId.nodeClaims,
      parentId: "karpenter",
      title: NodeClaim.crd.title,
      target: { pageId: pageId.nodeClaims },
      visible: computed(() => getNodeClaimStore() !== undefined),
      components: {},
    },
    {
      id: pageId.nodePools,
      parentId: "karpenter",
      title: NodePool.crd.title,
      target: { pageId: pageId.nodePools },
      visible: computed(() => getNodePoolStore() !== undefined),
      components: {},
    },
    {
      id: pageId.nodeOverlays,
      parentId: "karpenter",
      title: NodeOverlay.crd.title,
      target: { pageId: pageId.nodeOverlays },
      visible: computed(() => getNodeOverlayStore() !== undefined),
      components: {},
    },
    {
      id: pageId.ec2NodeClasses,
      parentId: "karpenter",
      title: EC2NodeClass.crd.title,
      target: { pageId: pageId.ec2NodeClasses },
      visible: computed(() => getEC2NodeClassStore() !== undefined),
      components: {},
    },
    {
      id: pageId.eksNodeClasses,
      parentId: "karpenter",
      title: EKSNodeClass.crd.title,
      target: { pageId: pageId.eksNodeClasses },
      visible: computed(() => getEKSNodeClassStore() !== undefined),
      components: {},
    },
    {
      id: pageId.aksNodeClasses,
      parentId: "karpenter",
      title: AKSNodeClassV1beta1.crd.title,
      target: { pageId: pageId.aksNodeClasses },
      // v1beta1 or v1alpha2: one entry for both.
      visible: computed(() => getAKSNodeClassStore() !== undefined),
      components: {},
    },
    {
      id: pageId.gceNodeClasses,
      parentId: "karpenter",
      title: GCENodeClass.crd.title,
      target: { pageId: pageId.gceNodeClasses },
      visible: computed(() => getGCENodeClassStore() !== undefined),
      components: {},
    },
    {
      id: pageId.gceCustomMachineTypes,
      parentId: "karpenter",
      title: GCECustomMachineType.crd.title,
      target: { pageId: pageId.gceCustomMachineTypes },
      visible: computed(() => getGCECustomMachineTypeStore() !== undefined),
      components: {},
    },
  ];
}
