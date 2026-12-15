import { html, raw } from "hono/html";
import type { HtmlEscapedString } from "hono/utils/html";
import { layout, ICONS } from "../layout";
import type { DocType, FlowEntry } from "../../types";

export function money(n: number): string {
  return "€" + n.toFixed(2);
}

export function statusBadgeClass(status: string): "ok" | "warn" | "danger" | "neutral" {
  if (status.startsWith("Blocked") || status === "Rejected") return "danger";
  if (["Paid", "Cleared", "Matched", "Released", "Delivered", "Billed", "Posted"].includes(status)) return "ok";
  return "neutral";
}

export function statusBadge(status: string, testid = "status-badge") {
  return html`<span class="badge ${statusBadgeClass(status)}" id="${testid}" data-testid="${testid}">${status}</span>`;
}

// List Report floorplan: a filter-bar strip that does a client-side text
// filter over the target table's rows (wired by the global script in
// layout.ts) — no backend/query involved.
export function filterBar(tableId: string, label = "Search") {
  return html`<div class="filter-bar" data-target="${tableId}" data-testid="filter-bar">
    <span class="filter-bar-label">${label}</span>
    <input type="search" placeholder="Filter this list…" aria-label="Filter" data-testid="filter-bar-input" />
    <button type="button" class="btn secondary filter-go-btn" data-testid="filter-bar-go">Go</button>
  </div>`;
}

// Object Page floorplan: title + Object Status (as semantic text, via
// statusBadge) + a row of key facets (label above value).
export function objectPageHeader(opts: {
  title: string;
  titleTestid: string;
  status: string;
  statusTestid: string;
  facets: { label: string; value: HtmlEscapedString | Promise<HtmlEscapedString> | string }[];
}) {
  const facetsHtml = opts.facets
    .map((f) => html`<div class="facet"><span class="facet-label">${f.label}</span><span class="facet-value">${f.value}</span></div>`)
    .join("");
  return html`<div class="object-header">
    <div class="object-title-row">
      <h1 id="${opts.titleTestid}" data-testid="${opts.titleTestid}">${opts.title}</h1>
      ${statusBadge(opts.status, opts.statusTestid)}
    </div>
    <div class="facets-row">${raw(facetsHtml)}</div>
  </div>`;
}

// Object Page floorplan: sticky in-page anchor bar linking to content sections.
export function anchorBar(items: { href: string; label: string }[]) {
  const linksHtml = items.map((i) => `<a href="${i.href}">${i.label}</a>`).join("");
  return html`<nav class="anchor-bar" data-testid="anchor-bar">${raw(linksHtml)}</nav>`;
}

const FLOW_HREF: Partial<Record<DocType, (n: string) => string>> = {
  purchase_order: (n) => `/purchase-orders/${n}`,
  goods_receipt: (n) => `/goods-receipts/${n}`,
  supplier_invoice: (n) => `/supplier-invoices/${n}`,
  sales_order: (n) => `/sales-orders/${n}`,
  delivery: (n) => `/deliveries/${n}`,
  billing_document: (n) => `/billing/${n}`,
};

const FLOW_LABEL: Record<DocType, string> = {
  purchase_order: "Purchase Order",
  goods_receipt: "Goods Receipt",
  supplier_invoice: "Supplier Invoice",
  sales_order: "Sales Order",
  delivery: "Delivery",
  billing_document: "Billing Document",
  payment: "Payment",
};

export function docFlowPanel(entries: FlowEntry[]) {
  if (entries.length === 0) {
    return html`<div class="panel" id="doc-flow-panel" data-testid="doc-flow-panel">
      <h2 style="margin-top:0">Document Flow</h2>
      <p class="muted" data-testid="doc-flow-empty">No related documents yet.</p>
    </div>`;
  }

  const rows = entries
    .map((e) => {
      const hrefFn = FLOW_HREF[e.type];
      const inner = hrefFn
        ? html`<a class="link" data-testid="flow-item-link" href="${hrefFn(e.number)}">${e.number}</a>`
        : html`<span data-testid="flow-item-number">${e.number}</span>`;
      return html`<div class="flow-item" data-testid="flow-item">
        <span class="flow-type">${FLOW_LABEL[e.type]}</span>
        ${inner}
        ${statusBadge(e.status, `flow-item-status`)}
      </div>`;
    })
    .join("");

  return html`<div class="panel" id="doc-flow-panel" data-testid="doc-flow-panel">
    <h2 style="margin-top:0">Document Flow</h2>
    <div class="flow-list">${raw(rows)}</div>
  </div>`;
}

export function loginPage(opts: { error?: "missing" | "invalid"; username?: string } = {}) {
  const errorMessage =
    opts.error === "missing"
      ? "Please enter both a username and password."
      : opts.error === "invalid"
        ? "Invalid username or password. Please try again."
        : null;

  return layout(
    "Log in",
    html`<div class="login-wrap">
      <div class="login-brand">
        <span class="brand-icon-lg">${raw(ICONS.logo)}</span>
        <h1 id="login-brand-title">WeSAP</h1>
      </div>
      <div class="panel login-card">
        <p class="muted login-subtitle">Sign in to continue</p>
        ${errorMessage ? html`<div class="error" id="login-error" data-testid="login-error">${errorMessage}</div>` : ""}
        <form id="login-form" data-testid="login-form" method="post" action="/login">
          <div class="field">
            <label for="username">Username</label>
            <input type="text" id="username" name="username" data-testid="login-username" autocomplete="username" value="${opts.username ?? ""}" required />
          </div>
          <div class="field">
            <label for="password">Password</label>
            <input type="password" id="password" name="password" data-testid="login-password" autocomplete="current-password" required />
          </div>
          <button type="submit" class="btn" id="login-submit" data-testid="login-submit" style="width:100%">Log in</button>
        </form>
      </div>
    </div>`,
    { loggedIn: false }
  );
}

export function notFoundPage(opts: { entity: string; identifier: string }) {
  const title = `${opts.entity} Not Found`;
  const message = `We couldn't find a ${opts.entity.toLowerCase()} with number "${opts.identifier}".`;

  return layout(
    title,
    html`<div class="not-found" id="not-found-page" data-testid="not-found-page">
      <span class="not-found-icon">${raw(ICONS.notFound)}</span>
      <h1>${title}</h1>
      <p class="muted" data-testid="not-found-message">${message}</p>
      <a class="btn" id="back-to-launchpad-btn" data-testid="back-to-launchpad-btn" href="/">Back to Launchpad</a>
    </div>`,
    { loggedIn: true }
  );
}

interface LaunchpadTile {
  href: string;
  icon: string;
  title: string;
  role: string; // launchpad group header
  process: string; // subtitle tag shown under the tile name
  testid: string;
}

// Role-based launchpad grouping. Order here is the display order within
// each group; TILES order + GROUP_ORDER together fix the full layout.
const TILES: LaunchpadTile[] = [
  { href: "/purchase-orders", icon: ICONS.po, title: "Purchase Orders", role: "Purchaser", process: "Purchase-to-Pay", testid: "tile-purchase-orders" },
  { href: "/goods-receipts", icon: ICONS.gr, title: "Goods Receipts", role: "Purchaser", process: "Purchase-to-Pay", testid: "tile-goods-receipts" },
  { href: "/supplier-invoices", icon: ICONS.si, title: "Supplier Invoices", role: "Accounts Payable", process: "Purchase-to-Pay", testid: "tile-supplier-invoices" },
  { href: "/payments", icon: ICONS.payments, title: "Payments", role: "Accounts Payable", process: "Purchase-to-Pay", testid: "tile-payments" },
  { href: "/sales-orders", icon: ICONS.so, title: "Sales Orders", role: "Sales", process: "Order-to-Cash", testid: "tile-sales-orders" },
  { href: "/deliveries", icon: ICONS.delivery, title: "Deliveries", role: "Sales", process: "Order-to-Cash", testid: "tile-deliveries" },
  { href: "/billing", icon: ICONS.billing, title: "Billing", role: "Billing / Accounts Receivable", process: "Order-to-Cash", testid: "tile-billing" },
  {
    href: "/incoming-payments",
    icon: ICONS.incomingPayments,
    title: "Incoming Payments",
    role: "Billing / Accounts Receivable",
    process: "Order-to-Cash",
    testid: "tile-incoming-payments",
  },
];

// Fiori launchpad: tiles grouped under a role header, in a fixed order —
// the groups themselves are new wrapper markup only, every tile keeps its
// existing id/data-testid/href unchanged.
const GROUP_ORDER = ["Purchaser", "Accounts Payable", "Sales", "Billing / Accounts Receivable"] as const;

function tileHtml(t: LaunchpadTile, subTestid: string, subOverride?: string): string {
  return `<a class="tile" id="${t.testid}" data-testid="${t.testid}" href="${t.href}">
    <span class="tile-icon">${t.icon}</span>
    <div><div class="tile-title">${t.title}</div><div class="tile-sub" data-testid="${subTestid}">${subOverride ?? t.process}</div></div>
  </a>`;
}

export function launchpadPage(worklistCount: number) {
  const groups = new Map<string, string[]>(GROUP_ORDER.map((g) => [g, []]));
  for (const t of TILES) groups.get(t.role)!.push(tileHtml(t, `${t.testid}-sub`));
  // Worklist lives under Accounts Payable, keeping its live item-count subtitle.
  groups.get("Accounts Payable")!.push(
    tileHtml(
      { href: "/worklist", icon: ICONS.worklist, title: "Worklist", role: "Accounts Payable", process: "", testid: "tile-worklist" },
      "worklist-tile-count",
      `${worklistCount} item${worklistCount === 1 ? "" : "s"} need attention`
    )
  );

  const groupsHtml = GROUP_ORDER.filter((g) => (groups.get(g)?.length ?? 0) > 0)
    .map(
      (g) => html`<div class="tile-group" data-testid="tile-group-${g.toLowerCase().replace(/[^a-z0-9]+/g, "-")}">
        <div class="tile-group-header">${g}</div>
        <div class="tile-grid">${raw(groups.get(g)!.join(""))}</div>
      </div>`
    )
    .join("");

  return layout(
    "Launchpad",
    html`<div class="page-header">
        <div>
          <h1>WeSAP</h1>
          <p class="muted">Company Code 1000 · WeDemo Inc</p>
        </div>
      </div>
      <div id="launchpad-tiles" data-testid="launchpad-tiles">${raw(groupsHtml)}</div>`,
    { loggedIn: true, active: "launchpad" }
  );
}
