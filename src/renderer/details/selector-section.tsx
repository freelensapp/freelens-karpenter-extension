import { Renderer } from "@freelensapp/extensions";
import { Badges } from "../components/shared/Badges";
import { formatSelectorTerm } from "./fields";
import { notTrueReason } from "./karpenter-v1";

import type { Condition } from "../api/types";

const {
  Component: { DrawerItem, DrawerTitle },
} = Renderer;

export interface SelectorSectionProps {
  title: string;
  /** The condition that says whether the terms resolved, such as `SubnetsReady`. */
  condition: string;
  conditions: Condition[] | undefined;
  terms: object[] | undefined;
  /** What the terms resolved to, from the status, as text; empty where the status does not have it. */
  resolved: string[];
}

/**
 * The selector terms of one kind of resource of a node class on AWS next to what Karpenter resolved them to, and why
 * they did not resolve when their condition is not `True`; nothing when the node class has neither terms nor resolved
 * values.
 */
export function SelectorSection({ title, condition, conditions, terms = [], resolved }: SelectorSectionProps) {
  const notReady = notTrueReason(conditions, condition);
  if (terms.length === 0 && resolved.length === 0 && notReady === undefined) return null;

  return (
    <>
      <DrawerTitle>{title}</DrawerTitle>
      <DrawerItem name="Not Ready" hidden={notReady === undefined}>
        {notReady}
      </DrawerItem>
      <Badges name="Selector Terms" texts={terms.map(formatSelectorTerm)} />
      <Badges name="Resolved" texts={resolved} />
    </>
  );
}
