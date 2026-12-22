import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { NodePool } from "../api/nodepool/nodepool-v1";
import { Badges } from "../components/shared/Badges";
import { DetailsLink } from "../components/shared/DetailsLink";
import { LoadErrors } from "../components/shared/LoadErrors";
import { nodeClaimSource, nodeOverlaySource } from "../data/load-error-sources";
import { detectProvider, nodeClassSelfLink } from "../data/nodeclass";
import { getNodeClaimStore, getNodeOverlayStore } from "../data/stores";
import { useSubscribedStores } from "../data/use-subscribed-stores";
import { nodeClaimSelfLink, nodeOverlaySelfLink, nodeSelfLink } from "../utils/kube-helpers";
import { hasLoadErrors } from "../utils/load-errors";
import { formatBudget, formatRequirement, formatTaint, notTrueReason, resourceRows } from "./karpenter-v1";
import { nodeClaimsOfNodePool, overlaysOfNodePool, rejectedOverlaysOfNodePool } from "./nodepool-relations";

const {
  Component: { DrawerItem, DrawerItemLabels, DrawerTitle, WithTooltip },
} = Renderer;

/**
 * The details of a NodePool of karpenter.sh/v1, after the host's own: the metadata, the printer columns and the
 * conditions, and the events of the object at the end. Grouped as the Go structs group the fields: the spec and its
 * status, the template of its NodeClaims, its disruption, then the objects around it.
 *
 * An observer: it reads the NodeClaims and NodeOverlays from their stores, which it loads when the page under the
 * drawer has not.
 */
export const NodePoolDetails = observer(({ object: nodePool }: Renderer.Component.KubeObjectDetailsProps<NodePool>) => {
  const nodeClaimStore = getNodeClaimStore();
  const nodeOverlayStore = getNodeOverlayStore();
  useSubscribedStores([nodeClaimStore, nodeOverlayStore]);

  const { spec, status } = nodePool;
  const template = NodePool.getTemplateSpec(nodePool);
  const metadata = spec?.template?.metadata;
  const nodeClassRef = template?.nodeClassRef;
  const disruption = spec?.disruption;
  const resources = resourceRows(status?.resources, spec?.limits);
  const nodeClaims = nodeClaimsOfNodePool(nodePool, nodeClaimStore?.items ?? []);
  const overlays = overlaysOfNodePool(nodePool, nodeOverlayStore?.items ?? []);
  const rejectedOverlays = rejectedOverlaysOfNodePool(nodePool, nodeOverlayStore?.items ?? []);

  const notReady = notTrueReason(status?.conditions, "Ready");

  return (
    <>
      <DrawerItem name="Not Ready" hidden={notReady === undefined}>
        {notReady}
      </DrawerItem>
      <DrawerItem name="Node Class" hidden={!nodeClassRef}>
        {nodeClassRef && (
          <DetailsLink
            selfLink={nodeClassSelfLink(nodeClassRef.name, detectProvider(nodeClassRef))}
            title={`Open ${nodeClassRef.kind} ${nodeClassRef.name}`}
          >
            {`${nodeClassRef.kind} ${nodeClassRef.name}`}
          </DetailsLink>
        )}
      </DrawerItem>
      <DrawerItem name="Weight">{NodePool.getWeight(nodePool)}</DrawerItem>
      <DrawerItem name="Replicas" hidden={spec?.replicas === undefined}>
        {`${spec?.replicas} (static Node Pool)`}
      </DrawerItem>
      <DrawerItem name="Nodes" hidden={status?.nodes === undefined}>
        {status?.nodes}
      </DrawerItem>
      <DrawerItem name="Node Class Observed Generation" hidden={status?.nodeClassObservedGeneration === undefined}>
        {status?.nodeClassObservedGeneration}
      </DrawerItem>

      {resources.length > 0 && (
        <>
          <DrawerTitle>Resources (in use / limit)</DrawerTitle>
          {resources.map(({ name, inUse, limit, written }) => (
            <DrawerItem key={name} name={name}>
              <WithTooltip tooltip={written}>{`${inUse ?? "-"} / ${limit ?? "no limit"}`}</WithTooltip>
            </DrawerItem>
          ))}
        </>
      )}

      <DrawerTitle>Node Claim Template</DrawerTitle>
      <DrawerItemLabels name="Labels" labels={metadata?.labels ?? {}} />
      <DrawerItemLabels name="Annotations" labels={metadata?.annotations ?? {}} />
      <Badges name="Requirements" texts={(template?.requirements ?? []).map(formatRequirement)} />
      <Badges name="Taints" texts={(template?.taints ?? []).map(formatTaint)} />
      <Badges name="Startup Taints" texts={(template?.startupTaints ?? []).map(formatTaint)} />
      <DrawerItem name="Expire After" hidden={!template?.expireAfter}>
        {template?.expireAfter}
      </DrawerItem>
      <DrawerItem name="Termination Grace Period" hidden={!template?.terminationGracePeriod}>
        {template?.terminationGracePeriod}
      </DrawerItem>

      <DrawerTitle>Disruption</DrawerTitle>
      <DrawerItem name="Consolidation Policy" hidden={!disruption?.consolidationPolicy}>
        {disruption?.consolidationPolicy}
      </DrawerItem>
      <DrawerItem name="Consolidate After" hidden={!disruption?.consolidateAfter}>
        {disruption?.consolidateAfter}
      </DrawerItem>
      <Badges name="Budgets" texts={(disruption?.budgets ?? []).map(formatBudget)} />

      <DrawerTitle>Node Claims</DrawerTitle>
      {(nodeClaims.length === 0 || hasLoadErrors(nodeClaimStore)) && (
        <DrawerItem name="Node Claims">
          <LoadErrors sources={[nodeClaimSource()]}>None</LoadErrors>
        </DrawerItem>
      )}
      {nodeClaims.map((nodeClaim) => (
        <DrawerItem key={nodeClaim.getName()} name={nodeClaim.status?.nodeName ? "Node" : "Pending"}>
          <DetailsLink
            selfLink={nodeClaimSelfLink(nodeClaim.getName())}
            title={`Open Node Claim ${nodeClaim.getName()}`}
          >
            {nodeClaim.getName()}
          </DetailsLink>
          {nodeClaim.status?.nodeName && (
            <>
              {" ("}
              <DetailsLink
                selfLink={nodeSelfLink(nodeClaim.status.nodeName)}
                title={`Open Node ${nodeClaim.status.nodeName}`}
              >
                {nodeClaim.status.nodeName}
              </DetailsLink>
              {")"}
            </>
          )}
        </DrawerItem>
      ))}

      {nodeOverlayStore && (
        <>
          <DrawerTitle>Node Overlays</DrawerTitle>
          {(overlays.length === 0 || hasLoadErrors(nodeOverlayStore)) && (
            <DrawerItem name="Node Overlays">
              <LoadErrors sources={[nodeOverlaySource()]}>None applies</LoadErrors>
            </DrawerItem>
          )}
          {overlays.map((overlay) => (
            <DrawerItem key={overlay.name} name={`Weight ${overlay.weight}`}>
              <DetailsLink selfLink={nodeOverlaySelfLink(overlay.name)} title={`Open Node Overlay ${overlay.name}`}>
                {overlay.name}
              </DetailsLink>
              {overlay.changes ? ` (${overlay.changes})` : ""}
            </DrawerItem>
          ))}
          {rejectedOverlays.map((overlay) => (
            <DrawerItem key={overlay.name} name="Not Applied">
              <DetailsLink selfLink={nodeOverlaySelfLink(overlay.name)} title={`Open Node Overlay ${overlay.name}`}>
                {overlay.name}
              </DetailsLink>
              {overlay.changes ? ` (${overlay.changes})` : ""}
              {`: ${overlay.reason}`}
            </DrawerItem>
          ))}
        </>
      )}
    </>
  );
});
