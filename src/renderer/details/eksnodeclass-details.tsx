import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { nodePoolsOfNodeClass } from "../components/NodeClassesTab/nodeclass-card";
import { Badges } from "../components/shared/Badges";
import { CollapsedText } from "../components/shared/CollapsedText";
import { DetailsLink } from "../components/shared/DetailsLink";
import { LoadErrors } from "../components/shared/LoadErrors";
import { nodePoolSource } from "../data/load-error-sources";
import { getNodePoolStore } from "../data/stores";
import { useSubscribedStores } from "../data/use-subscribed-stores";
import { nodePoolSelfLink } from "../utils/kube-helpers";
import { formatCapacityReservation, formatSecurityGroup, formatSubnet } from "./ec2nodeclass-fields";
import {
  certificateBundleSummary,
  decodeCertificateBundle,
  formatEKSNetworkInterface,
  formatHugePageEntry,
  kubeletTexts,
} from "./eksnodeclass-fields";
import { fieldTexts } from "./fields";
import { notTrueReason } from "./karpenter-v1";
import { SelectorSection } from "./selector-section";

import type { NodeClass as EKSNodeClass } from "../api/nodeclass/nodeclass-v1";

const {
  Component: { BadgeBoolean, DrawerItem, DrawerItemLabels, DrawerTitle },
} = Renderer;

/** A flag of the spec; nothing when it is not set. */
function FlagItem({ name, value }: { name: string; value: boolean | undefined }) {
  return (
    <DrawerItem name={name} hidden={value === undefined}>
      <BadgeBoolean value={!!value} />
    </DrawerItem>
  );
}

/**
 * The details of a NodeClass of eks.amazonaws.com/v1, the node class of EKS Auto Mode, after the host's own: the
 * metadata, its readiness and the conditions, and the events of the object at the end. Grouped as the CRD groups
 * the fields: the instance profile, the selector terms of each resource next to what they resolved to, where the status
 * has it, the storage, the network, the security and the compute settings of the nodes, then the NodePools that use it.
 *
 * An observer: it reads the NodePools from their store, which it loads when the page under the drawer has not.
 */
export const EKSNodeClassDetails = observer(
  ({ object: nodeClass }: Renderer.Component.KubeObjectDetailsProps<EKSNodeClass>) => {
    const nodePoolStore = getNodePoolStore();
    useSubscribedStores([nodePoolStore]);

    const { spec, status } = nodeClass;
    const conditions = status?.conditions;
    const notReady = notTrueReason(conditions, "Ready");
    const notValidated = notTrueReason(conditions, "ValidationSucceeded");
    const notInstanceProfileReady = notTrueReason(conditions, "InstanceProfileReady");
    const nodePools = nodePoolsOfNodeClass(nodeClass, nodePoolStore?.items ?? [])
      .map((nodePool) => nodePool.getName())
      .sort((a, b) => a.localeCompare(b));
    const placementGroup = spec?.placementGroupSelector;
    const networking = spec?.advancedNetworking;
    const security = spec?.advancedSecurity;
    const compute = spec?.advancedCompute;
    const certificateBundles = spec?.certificateBundles ?? [];

    return (
      <>
        <DrawerItem name="Not Ready" hidden={notReady === undefined}>
          {notReady}
        </DrawerItem>
        <DrawerItem name="Not Validated" hidden={notValidated === undefined}>
          {notValidated}
        </DrawerItem>

        <DrawerTitle>Instance Profile</DrawerTitle>
        <DrawerItem name="Not Ready" hidden={notInstanceProfileReady === undefined}>
          {notInstanceProfileReady}
        </DrawerItem>
        <DrawerItem name="Role" hidden={spec?.role === undefined}>
          {spec?.role}
        </DrawerItem>
        <DrawerItem name="Instance Profile" hidden={!spec?.instanceProfile}>
          {spec?.instanceProfile}
        </DrawerItem>
        <DrawerItem name="Resolved" hidden={!status?.instanceProfile}>
          {status?.instanceProfile}
        </DrawerItem>

        <SelectorSection
          title="Subnets"
          condition="SubnetsReady"
          conditions={conditions}
          terms={spec?.subnetSelectorTerms}
          resolved={(status?.subnets ?? []).map(formatSubnet)}
        />
        <SelectorSection
          title="Security Groups"
          condition="SecurityGroupsReady"
          conditions={conditions}
          terms={spec?.securityGroupSelectorTerms}
          resolved={(status?.securityGroups ?? []).map(formatSecurityGroup)}
        />
        <SelectorSection
          title="Pod Subnets"
          condition="PodSubnetsReady"
          conditions={conditions}
          terms={spec?.podSubnetSelectorTerms}
          resolved={[]}
        />
        <SelectorSection
          title="Pod Security Groups"
          condition="PodSecurityGroupsReady"
          conditions={conditions}
          terms={spec?.podSecurityGroupSelectorTerms}
          resolved={[]}
        />
        <SelectorSection
          title="Capacity Reservations"
          condition="CapacityReservationsReady"
          conditions={conditions}
          terms={spec?.capacityReservationSelectorTerms}
          resolved={(status?.capacityReservations ?? []).map(formatCapacityReservation)}
        />
        <SelectorSection
          title="Placement Group"
          condition="PlacementGroupReady"
          conditions={conditions}
          terms={placementGroup ? [placementGroup] : []}
          resolved={[]}
        />

        <DrawerTitle>Nodes</DrawerTitle>
        <Badges name="Ephemeral Storage" texts={fieldTexts(spec?.ephemeralStorage)} />
        <DrawerItemLabels name="Tags" labels={spec?.tags ?? {}} />
        <DrawerItem name="Context" hidden={!spec?.context}>
          {spec?.context}
        </DrawerItem>

        <DrawerTitle>Network</DrawerTitle>
        <DrawerItem name="Network Policy" hidden={!spec?.networkPolicy}>
          {spec?.networkPolicy}
        </DrawerItem>
        <DrawerItem name="Network Policy Event Logs" hidden={!spec?.networkPolicyEventLogs}>
          {spec?.networkPolicyEventLogs}
        </DrawerItem>
        <DrawerItem name="SNAT Policy" hidden={!spec?.snatPolicy}>
          {spec?.snatPolicy}
        </DrawerItem>
        <FlagItem name="Associate Public IP Address" value={networking?.associatePublicIPAddress} />
        <FlagItem name="IPv4 Egress" value={networking?.enableV4Egress} />
        <FlagItem name="IPv6 Egress" value={networking?.enableV6Egress} />
        <DrawerItem name="IPv4 Prefix Size" hidden={!networking?.ipv4PrefixSize}>
          {networking?.ipv4PrefixSize}
        </DrawerItem>
        <DrawerItem name="Source/Dest Check" hidden={!networking?.sourceDestCheck}>
          {networking?.sourceDestCheck}
        </DrawerItem>
        <Badges
          name="Network Interfaces"
          texts={(networking?.networkInterfaces ?? []).map(formatEKSNetworkInterface)}
        />
        <Badges name="Connection Tracking" texts={fieldTexts(networking?.connectionTracking)} />
        <DrawerItem name="HTTPS Proxy" hidden={!networking?.httpsProxy}>
          {networking?.httpsProxy}
        </DrawerItem>
        <Badges name="No Proxy" texts={networking?.noProxy ?? []} />
        <DrawerItem name="CoreDNS Config Map" hidden={!networking?.coredns}>
          {networking?.coredns?.configMapRef.name}
        </DrawerItem>

        {(security || certificateBundles.length > 0) && (
          <>
            <DrawerTitle>Security</DrawerTitle>
            <FlagItem name="FIPS" value={security?.fips} />
            <DrawerItem name="Kernel Lockdown" hidden={!security?.kernelLockdown}>
              {security?.kernelLockdown}
            </DrawerItem>
            {certificateBundles.map((bundle, index) => (
              <CollapsedText
                // A bundle without a name has nothing else to tell it by, and the list does not change in place.
                key={bundle.name ?? index}
                name="Certificate Bundle"
                text={decodeCertificateBundle(bundle) ?? bundle.data}
                summary={certificateBundleSummary(bundle)}
              />
            ))}
          </>
        )}

        {compute && (
          <>
            <DrawerTitle>Compute</DrawerTitle>
            <Badges name="Kubelet" texts={kubeletTexts(compute.kubelet)} />
            <Badges name="Eviction" texts={fieldTexts(compute.kubelet?.eviction)} />
            <Badges name="Sysctls" texts={fieldTexts(compute.kernel?.sysctl)} />
            <Badges name="Huge Pages" texts={(compute.hugepages?.pages ?? []).map(formatHugePageEntry)} />
            <Badges name="Transparent Huge Pages" texts={fieldTexts(compute.hugepages?.transparent)} />
          </>
        )}

        {nodePoolStore && (
          <>
            <DrawerTitle>Node Pools</DrawerTitle>
            <DrawerItem name="Used By">
              {nodePools.map((name, index) => (
                <span key={name}>
                  {index > 0 && ", "}
                  <DetailsLink selfLink={nodePoolSelfLink(name)} title={`Open Node Pool ${name}`}>
                    {name}
                  </DetailsLink>
                </span>
              ))}
              <LoadErrors sources={[nodePoolSource()]}>{nodePools.length === 0 && "None"}</LoadErrors>
            </DrawerItem>
          </>
        )}
      </>
    );
  },
);
