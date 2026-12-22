// Minimal stub of `@freelensapp/extensions` for unit tests.
//
// The published package is a shim that reads `Common`, `Main` and `Renderer`
// off `globalThis.FreelensExtensionApi`, which the Freelens host sets before it
// loads an extension. A Vitest process has no host, so importing the real
// package throws. `vitest.config.ts` aliases the import to this file instead.
// The package ships no mocks of its own to use in its place.
//
// Only the surface the tests exercise is stubbed here, and only at runtime: the
// tests are type-checked against the real declaration of the package. Extend it
// as your tests need more of the host API.
import { createElement, Fragment, type ReactNode } from "react";
import { vi } from "vitest";

class LensExtensionKubeObject {
  apiVersion?: string;
  kind?: string;
  metadata?: { name?: string; namespace?: string };
  spec?: unknown;
  status?: unknown;

  constructor(data: Record<string, unknown> = {}) {
    Object.assign(this, data);
  }

  // As the host's, from the metadata.
  getName() {
    return this.metadata?.name ?? "";
  }

  // An empty namespace is undefined, as the host's.
  getNs() {
    return this.metadata?.namespace || undefined;
  }

  // The host returns the store it registered for one of the class's
  // `crd.apiVersions`, and throws when there is none. Without a host there is
  // never one; a test that needs a store spies on `getStore` of its class.
  static getStore(): never {
    throw new Error(`Store for ${this.name} is not registered. Extension won't work correctly.`);
  }
}

// The drawer components as plain elements: a title, and an item with its name unless it is hidden.
function DrawerTitle({ children }: { children?: ReactNode }) {
  return createElement("h3", null, children);
}

function DrawerItem({ name, hidden, children }: { name: ReactNode; hidden?: boolean; children?: ReactNode }) {
  return hidden
    ? null
    : createElement(Fragment, null, createElement("span", null, name), createElement("span", null, children));
}

// A badge as its label, and the labels of a drawer item as `key=value` badges, unless there are none.
function Badge({ label, className }: { label?: ReactNode; className?: string }) {
  return createElement("span", { className }, label);
}

// The panel of a card with the props of the host's, and its public class. No panel here is a button, so neither is this.
function Card({
  className,
  children,
  ...props
}: {
  onClick?: () => void;
  "aria-label"?: string;
  className?: string;
  "data-testid"?: string;
  children?: ReactNode;
}) {
  return createElement("section", { ...props, className: className ? `Card ${className}` : "Card" }, children);
}

// The text of a flag, as the host's, and its class, named after the value rather than the host's CSS module.
function getBooleanText(value?: boolean) {
  return value === undefined ? "-" : value ? "True" : "False";
}

function getBooleanClass(value?: boolean) {
  return value === undefined ? "undefined" : value ? "true" : "false";
}

function BadgeBoolean({ value }: { value?: boolean }) {
  return createElement(Badge, { className: getBooleanClass(value), label: getBooleanText(value) });
}

function DrawerItemLabels({ name, labels }: { name: ReactNode; labels: Record<string, string> | string[] }) {
  const texts = Array.isArray(labels) ? labels : Object.entries(labels).map(([key, value]) => `${key}=${value}`);
  return texts.length === 0
    ? null
    : createElement(DrawerItem, { name }, ...texts.map((text) => createElement(Badge, { key: text, label: text })));
}

// An icon as an empty element.
function Icon() {
  return createElement("i");
}

// A text with its tooltip, and the age of an object, as plain elements.
function WithTooltip({ children }: { children?: ReactNode }) {
  return createElement("span", null, children);
}

function KubeObjectAge() {
  return createElement("span", null, "age");
}

// A date as the text it was given.
function LocaleDate({ date }: { date: string | Date }) {
  return createElement("span", null, String(date));
}

// The layout of a page as its content.
function TabLayout({ children }: { children?: ReactNode }) {
  return createElement("div", null, children);
}

// The status code of a failed request, as the host's: of the `Status` at the end of the causes of the error.
function getStatusCode(error: unknown): number | undefined {
  return error instanceof Error ? getStatusCode(error.cause) : (error as { code?: number } | undefined)?.code;
}

// The registration of the printer columns of a kind, as the host's, for the class's own versions unless others are given.
function columnsFor(
  kubeObjectClass: { kind: string; crd: { apiVersions: string[] } },
  { columns, apiVersions = kubeObjectClass.crd.apiVersions }: { columns: object; apiVersions?: string[] },
) {
  return { kind: kubeObjectClass.kind, apiVersions: [...apiVersions], columns: { ...columns } };
}

// The list of a store as a plain table: the title, the header cells and the cells of every item of the store.
function KubeObjectListLayout<I>({
  renderHeaderTitle,
  renderTableHeader,
  renderTableContents,
  store,
}: {
  renderHeaderTitle?: ReactNode;
  renderTableHeader?: { title?: ReactNode }[];
  renderTableContents: (item: I) => ReactNode[];
  store: { items: I[] };
}) {
  return createElement(
    "div",
    null,
    createElement("h2", null, renderHeaderTitle),
    createElement(
      "table",
      null,
      createElement(
        "thead",
        null,
        createElement("tr", null, ...(renderTableHeader ?? []).map((cell) => createElement("th", null, cell.title))),
      ),
      createElement(
        "tbody",
        null,
        ...store.items.map((item) =>
          createElement("tr", null, ...renderTableContents(item).map((cell) => createElement("td", null, cell))),
        ),
      ),
    ),
  );
}

// `unitsToBytes` and `bytesToUnits` of the host, with their logic copied from
// `packages/utility-features/utilities/src/convertMemory.ts` of freelensapp/freelens v2.2.0, edges included, so that
// the tests see what the host does: `NaN`, `N/A`, and a quantity found anywhere in the text.
const magnitudes = new Map(["B", "KiB", "MiB", "GiB", "TiB", "PiB", "EiB"].map((unit, i) => [unit, 1024 ** i]));
const decimalMagnitudes = new Map([
  ["m", 1000 ** -1],
  ["k", 1000],
  ["M", 1000 ** 2],
  ["G", 1000 ** 3],
  ["T", 1000 ** 4],
  ["P", 1000 ** 5],
  ["E", 1000 ** 6],
]);
const unitRegex = /(?<value>[0-9]+(\.[0-9]*)?([eE][-+]?[0-9]+)?)(?<suffix>(B|[KMGTPE]iB?|[mkMGTPE]))?/;

function unitsToBytes(value: string): number {
  const groups = value.match(unitRegex)?.groups;
  if (!groups) return NaN;
  const { value: number = "", suffix } = groups;
  const parsedValue = parseFloat(number);
  if (!suffix) return parsedValue;
  const magnitude = magnitudes.get(suffix) ?? magnitudes.get(`${suffix}B`) ?? decimalMagnitudes.get(suffix);
  if (!magnitude) throw new Error("UnitRegex is wrong some how");
  return parseInt((parsedValue * magnitude).toFixed(1), 10);
}

function bytesToUnits(bytes: number, { precision = 1 }: { precision?: number } = {}): string {
  if (bytes <= 0 || Number.isNaN(bytes) || !Number.isFinite(bytes)) return "N/A";
  // The host's `iter.nth` gives the first entry for a negative index.
  const index = Math.max(Math.floor(Math.log(bytes) / Math.log(1024)), 0);
  const [suffix, magnitude] = [...magnitudes][index] ?? ["EiB", 1024 ** 6];
  return `${(bytes / magnitude).toFixed(precision)}${suffix}`;
}

export const Common = {
  Util: {
    bytesToUnits,
    unitsToBytes,
  },
};

export const Renderer = {
  Component: {
    Badge,
    BadgeBoolean,
    Card,
    DrawerItem,
    DrawerItemLabels,
    DrawerTitle,
    Icon,
    KubeObjectAge,
    KubeObjectListLayout,
    LineProgress: vi.fn(() => null),
    LocaleDate,
    PieChart: vi.fn(() => null),
    TabLayout,
    WithTooltip,
    getBooleanClass,
    getBooleanText,
  },
  K8sApi: {
    LensExtensionKubeObject,
    KubeApi: class KubeApi {},
    KubeObjectStore: class KubeObjectStore {},
    columnsFor,
    getStatusCode,
  },
  Navigation: {
    navigate: vi.fn(),
    showDetails: vi.fn(),
  },
};
