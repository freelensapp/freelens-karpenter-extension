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

export const Renderer = {
  Component: {
    Badge,
    BadgeBoolean,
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
