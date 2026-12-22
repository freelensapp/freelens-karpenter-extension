import { Renderer } from "@freelensapp/extensions";
import { AKSNodeClass as AKSNodeClassV1alpha2 } from "./api/aksnodeclass/aksnodeclass-v1alpha2";
import { AKSNodeClass as AKSNodeClassV1beta1 } from "./api/aksnodeclass/aksnodeclass-v1beta1";
import { EC2NodeClass } from "./api/ec2nodeclass/ec2nodeclass-v1";
import { GCECustomMachineType } from "./api/gcecustommachinetype/gcecustommachinetype-v1alpha1";
import { GCENodeClass } from "./api/gcenodeclass/gcenodeclass-v1alpha1";
import { NodeClaim } from "./api/nodeclaim/nodeclaim-v1";
import { NodeClass as EKSNodeClass } from "./api/nodeclass/nodeclass-v1";
import { NodeOverlay } from "./api/nodeoverlay/nodeoverlay-v1alpha1";
import { NodePool } from "./api/nodepool/nodepool-v1";
import { ReadyBadge } from "./components/shared/ReadyBadge";

import type { Common } from "@freelensapp/extensions";

const {
  K8sApi: { columnsFor },
} = Renderer;

const ready = { Render: ReadyBadge };
const hidden = { hidden: true } as const;

/**
 * How the host shows the printer columns of the kinds of `customResources`, in its details, before those of the
 * extension, and in its own list of the kind: Ready as the list pages of the extension show it, and none of the
 * others, whose values the details of the extension show.
 *
 * The keys are the `name`s of the `additionalPrinterColumns` of the CRD. The host ignores a name the CRD does not
 * have, and shows a column that is not named here as it is, so a wrong name shows as a value that is there twice; the
 * test compares the names with those of the CRDs. `Age` is not named: the host leaves it out of the details itself.
 */
export const customResourceColumns: Common.Types.CustomResourceColumnsRegistration[] = [
  columnsFor(NodePool, {
    columns: { Ready: ready, NodeClass: hidden, Nodes: hidden, Weight: hidden, CPU: hidden, Memory: hidden },
  }),
  columnsFor(NodeClaim, {
    columns: {
      Ready: ready,
      Type: hidden,
      Capacity: hidden,
      Zone: hidden,
      Node: hidden,
      ImageID: hidden,
      ID: hidden,
      NodePool: hidden,
      NodeClass: hidden,
      // The details show a drift with its reason; without one, the conditions of the host say so.
      Drifted: hidden,
    },
  }),
  columnsFor(NodeOverlay, { columns: { Ready: ready, Weight: hidden } }),
  columnsFor(EC2NodeClass, { columns: { Ready: ready, Role: hidden } }),
  columnsFor(EKSNodeClass, { columns: { Ready: ready, Role: hidden } }),
  // One entry for both versions, which have the same columns.
  columnsFor(AKSNodeClassV1beta1, {
    apiVersions: [...AKSNodeClassV1beta1.crd.apiVersions, ...AKSNodeClassV1alpha2.crd.apiVersions],
    columns: { Ready: ready, ImageFamily: hidden },
  }),
  columnsFor(GCENodeClass, { columns: { Ready: ready } }),
  columnsFor(GCECustomMachineType, { columns: { Ready: ready, MachineType: hidden } }),
];
