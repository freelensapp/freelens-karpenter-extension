import { Renderer } from "@freelensapp/extensions";
import { conditionFlag } from "../../utils/printer-columns";

const {
  Component: { BadgeBoolean },
} = Renderer;

export interface ReadyBadgeProps {
  /** The value of the Ready column: the status of the Ready condition, `undefined` without one. */
  value: unknown;
}

/**
 * The Ready column of a kind, in its list page and in the host's details: the host's badge of a boolean, `-` for
 * `Unknown` and for no condition. It takes the `value` the host gives to the `Render` of a printer column.
 */
export function ReadyBadge({ value }: ReadyBadgeProps) {
  return <BadgeBoolean value={conditionFlag(value)} />;
}
