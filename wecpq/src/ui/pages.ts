import { html, raw } from "hono/html";
import { layout, ICONS } from "./layout";
import type { Customer, Product, Quote, QuoteCurrency, QuoteStatus, QuoteWithItems } from "../types";
import type { DashboardStats, QuoteListResult } from "../db/queries";

const CURRENCY_SYMBOLS: Record<QuoteCurrency, string> = { EUR: "€", USD: "$", GBP: "£" };

function money(n: number, currency: QuoteCurrency = "EUR"): string {
  return `${CURRENCY_SYMBOLS[currency] ?? "€"}${n.toFixed(2)}`;
}

// Debounced as-you-type search: on input, fetch the endpoint with the
// current query and swap the response HTML straight into the results
// container (marked with X-Requested-With so the server returns just that
// fragment). The form still submits normally without JS.
function liveSearchScript(opts: { formId: string; inputId: string; clearId: string; resultsId: string; endpoint: string }): string {
  return `
    (function () {
      var form = document.getElementById(${JSON.stringify(opts.formId)});
      var input = document.getElementById(${JSON.stringify(opts.inputId)});
      var clearBtn = document.getElementById(${JSON.stringify(opts.clearId)});
      var results = document.getElementById(${JSON.stringify(opts.resultsId)});
      var endpoint = ${JSON.stringify(opts.endpoint)};
      var timer = null;
      var controller = null;

      function urlFor(q) {
        return endpoint + (q ? '?q=' + encodeURIComponent(q) : '');
      }

      function load(q) {
        if (controller) controller.abort();
        controller = new AbortController();
        fetch(urlFor(q), { headers: { 'X-Requested-With': 'fetch' }, signal: controller.signal })
          .then(function (res) { return res.text(); })
          .then(function (fragment) {
            results.innerHTML = fragment;
          })
          .catch(function (err) {
            if (err.name !== 'AbortError') throw err;
          });
        clearBtn.style.display = q ? 'inline-block' : 'none';
        history.replaceState(null, '', urlFor(q));
      }

      input.addEventListener('input', function () {
        clearTimeout(timer);
        var q = input.value;
        timer = setTimeout(function () { load(q); }, 250);
      });

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        clearTimeout(timer);
        load(input.value);
      });

      clearBtn.addEventListener('click', function () {
        input.value = '';
        clearTimeout(timer);
        load('');
        input.focus();
      });
    })();
  `;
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
        <h1 id="login-brand-title">WeCPQ</h1>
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

export function notFoundPage(opts: { entity: "Customer" | "Quote"; identifier: string }) {
  const title = `${opts.entity} Not Found`;
  const refLabel = opts.entity === "Quote" ? "ref" : "ID";
  const message = `We couldn't find a ${opts.entity.toLowerCase()} with ${refLabel} "${opts.identifier}".`;

  return layout(
    title,
    html`<div class="not-found" id="not-found-page" data-testid="not-found-page">
      <span class="not-found-icon">${raw(ICONS.notFound)}</span>
      <h1>${title}</h1>
      <p class="muted" data-testid="not-found-message">${message}</p>
      <a class="btn" id="back-to-dashboard-btn" data-testid="back-to-dashboard-btn" href="/">Back to Dashboard</a>
    </div>`,
    { loggedIn: true }
  );
}

// The table + pagination block, shared between the full dashboard page and
// the live-search fragment response (GET / with X-Requested-With: fetch).
export function quotesResultsPanel(quoteList: QuoteListResult, search: string) {
  const rows = quoteList.quotes
    .map(
      (q) => html`<tr id="quote-row-${q.ref}" data-testid="quote-row">
        <td><a class="link" data-testid="quote-link" href="/quotes/${q.ref}">${q.ref}</a></td>
        <td><a class="link" data-testid="quote-customer-link" href="/customers/${q.customer_ref_id}">${q.customer_name}</a></td>
        <td data-testid="quote-customer-ref-id">${q.customer_ref_id}</td>
        <td>${q.vendor}</td>
        <td><span class="badge ${q.status}">${q.status}</span></td>
        <td>${money(q.total_amount, q.currency)}</td>
        <td>${q.created_at.slice(0, 10)}</td>
      </tr>`
    )
    .join("");

  const emptyMessage = search ? "No quotes match your search." : "No quotes yet.";
  const totalPages = Math.max(1, Math.ceil(quoteList.total / quoteList.pageSize));
  const qParam = search ? `q=${encodeURIComponent(search)}&` : "";
  const pageLinks = Array.from({ length: totalPages }, (_, i) => i + 1)
    .map((p) =>
      p === quoteList.page
        ? html`<span class="page-num active" id="pagination-page-${p}" data-testid="pagination-page-current">${p}</span>`
        : html`<a class="page-num" id="pagination-page-${p}" data-testid="pagination-page" href="/?${qParam}page=${p}">${p}</a>`
    )
    .join("");

  return html`<div class="panel" id="quotes-results" data-testid="quotes-results">
    <table id="all-quotes-table" data-testid="all-quotes-table">
      <thead>
        <tr>
          <th>Ref</th>
          <th>Customer</th>
          <th>Customer ID</th>
          <th>Vendor</th>
          <th>Status</th>
          <th>Total</th>
          <th>Created</th>
        </tr>
      </thead>
      <tbody>${raw(rows || `<tr><td colspan="7" class="muted">${emptyMessage}</td></tr>`)}</tbody>
    </table>

    <div class="pagination" id="quotes-pagination" data-testid="quotes-pagination">
      <span class="muted" id="pagination-info" data-testid="pagination-info">${quoteList.total} quotes</span>
      <div class="page-numbers">${raw(pageLinks)}</div>
    </div>
  </div>`;
}

export function dashboardPage(stats: DashboardStats, quoteList: QuoteListResult, search: string) {
  return layout(
    "Dashboard",
    html`<div class="page-header">
        <h1>Dashboard</h1>
        <p class="muted">Overview of your quote pipeline.</p>
      </div>

      <div class="stat-grid" id="dashboard-stats" data-testid="dashboard-stats">
        <div class="stat-card" data-testid="stat-total-quotes">
          <span class="stat-icon indigo">${raw(ICONS.quotes)}</span>
          <div><div class="stat-value">${stats.totalQuotes}</div><div class="stat-label">Total Quotes</div></div>
        </div>
        <div class="stat-card" data-testid="stat-won">
          <span class="stat-icon green">${raw(ICONS.won)}</span>
          <div><div class="stat-value">${stats.wonCount}</div><div class="stat-label">Won</div></div>
        </div>
        <div class="stat-card" data-testid="stat-sent">
          <span class="stat-icon amber">${raw(ICONS.sent)}</span>
          <div><div class="stat-value">${stats.sentCount}</div><div class="stat-label">Sent</div></div>
        </div>
        <div class="stat-card" data-testid="stat-lost">
          <span class="stat-icon red">${raw(ICONS.lost)}</span>
          <div><div class="stat-value">${stats.lostCount}</div><div class="stat-label">Lost</div></div>
        </div>
      </div>

      <div class="list-toolbar">
        <h2>Quotes</h2>
        <form id="quote-search-form" data-testid="quote-search-form" method="get" action="/" class="search-form">
          <input
            type="text"
            id="quote-search-input"
            name="q"
            data-testid="quote-search-input"
            placeholder="Search by quote ref, customer name, or ID"
            value="${search}"
            autocomplete="off"
          />
          <button type="submit" class="btn" id="quote-search-submit" data-testid="quote-search-submit">Search</button>
          <button
            type="button"
            class="btn secondary"
            id="quote-search-clear"
            data-testid="quote-search-clear"
            style="display:${search ? "inline-block" : "none"}"
          >Clear</button>
        </form>
      </div>

      ${quotesResultsPanel(quoteList, search)}

      <script>${raw(liveSearchScript({ formId: "quote-search-form", inputId: "quote-search-input", clearId: "quote-search-clear", resultsId: "quotes-results", endpoint: "/" }))}</script>`,
    { loggedIn: true, active: "dashboard" }
  );
}

// The table block, shared between the full customers page and the
// live-search fragment response (GET /customers with X-Requested-With: fetch).
export function customersResultsPanel(customers: Customer[], search: string) {
  const rows = customers
    .map(
      (c) => html`<tr id="customer-row-${c.id}" data-testid="customer-row" data-customer-id="${c.id}">
        <td><a class="link" id="customer-link-${c.id}" data-testid="customer-link" href="/customers/${c.ref_id}">${c.name}</a></td>
        <td>${c.ref_id}</td>
        <td>${c.industry}</td>
        <td>${c.country}</td>
        <td>${c.account_owner}</td>
      </tr>`
    )
    .join("");

  const emptyMessage = search ? "No customers match your search." : "No customers yet.";

  return html`<div class="panel" id="customers-results" data-testid="customers-results">
    <table id="customers-table" data-testid="customers-table">
      <thead>
        <tr>
          <th>Name</th>
          <th>Ref ID</th>
          <th>Industry</th>
          <th>Country</th>
          <th>Account Owner</th>
        </tr>
      </thead>
      <tbody id="customers-table-body">${raw(rows || `<tr><td colspan="5" class="muted">${emptyMessage}</td></tr>`)}</tbody>
    </table>
  </div>`;
}

export function customersPage(customers: Customer[], search: string) {
  return layout(
    "Customers",
    html`<div class="page-header">
        <h1>Customers</h1>
        <p class="muted">All accounts in WeCPQ.</p>
      </div>

      <div class="list-toolbar">
        <a class="btn" id="new-customer-btn" data-testid="new-customer-btn" href="/customers/new">+ New Customer</a>
        <form id="customer-search-form" data-testid="customer-search-form" method="get" action="/customers" class="search-form">
          <input
            type="text"
            id="customer-search-input"
            name="q"
            data-testid="customer-search-input"
            placeholder="Search by name, ID, industry, country, or owner"
            value="${search}"
            autocomplete="off"
          />
          <button type="submit" class="btn" id="customer-search-submit" data-testid="customer-search-submit">Search</button>
          <button
            type="button"
            class="btn secondary"
            id="customer-search-clear"
            data-testid="customer-search-clear"
            style="display:${search ? "inline-block" : "none"}"
          >Clear</button>
        </form>
      </div>

      ${customersResultsPanel(customers, search)}

      <script>${raw(liveSearchScript({ formId: "customer-search-form", inputId: "customer-search-input", clearId: "customer-search-clear", resultsId: "customers-results", endpoint: "/customers" }))}</script>`,
    { loggedIn: true, active: "customers" }
  );
}

export function productsPage(products: Product[], filter: { vendor: string; q: string }) {
  const vendorOptions = ["", ...VENDORS]
    .map((v) => `<option value="${v}"${v === filter.vendor ? " selected" : ""}>${v || "All vendors"}</option>`)
    .join("");
  const rows = products
    .map(
      (p) => html`<tr id="product-row-${p.sku}" data-testid="product-row" data-sku="${p.sku}">
        <td data-testid="product-sku">${p.sku}</td>
        <td data-testid="product-description">${p.description}</td>
        <td data-testid="product-vendor">${p.vendor}</td>
        <td data-testid="product-category">${p.category}</td>
        <td data-testid="product-list-cost">${money(p.list_cost, "EUR")}</td>
      </tr>`
    )
    .join("");

  return layout(
    "Products",
    html`<div class="page-header">
        <h1>Products</h1>
        <p class="muted">The sales price book the quote form picks lines from. List cost is the cost price; margin is applied per quote.</p>
      </div>

      <div class="list-toolbar">
        <form id="product-filter-form" data-testid="product-filter-form" method="get" action="/products" class="search-form">
          <select id="product-vendor-filter" name="vendor" data-testid="product-vendor-filter">${raw(vendorOptions)}</select>
          <input type="text" id="product-search-input" name="q" data-testid="product-search-input" placeholder="Search by SKU or description" value="${filter.q}" autocomplete="off" />
          <button type="submit" class="btn" id="product-search-submit" data-testid="product-search-submit">Search</button>
        </form>
      </div>

      <div class="panel">
        <table id="products-table" data-testid="products-table">
          <thead>
            <tr><th>SKU</th><th>Description</th><th>Vendor</th><th>Category</th><th>List Cost</th></tr>
          </thead>
          <tbody>${raw(rows || `<tr><td colspan="5" class="muted">No products match.</td></tr>`)}</tbody>
        </table>
      </div>`,
    { loggedIn: true, active: "products" }
  );
}

export function newCustomerPage(opts: { error?: string } = {}) {
  return layout(
    "New Customer",
    html`<div class="page-header">
        <h1>New Customer</h1>
        <p class="muted">Add an account to WeCPQ.</p>
      </div>
      <div class="panel">
        ${opts.error ? html`<div class="error" id="customer-form-error" data-testid="customer-form-error">${opts.error}</div>` : ""}
        <form id="customer-form" data-testid="customer-form" method="post" action="/customers/new">
          <div class="field">
            <label for="name">Name</label>
            <input type="text" id="name" name="name" data-testid="customer-name-input" required />
          </div>
          <div class="two-col">
            <div class="field">
              <label for="industry">Industry</label>
              <input type="text" id="industry" name="industry" data-testid="customer-industry-input" required />
            </div>
            <div class="field">
              <label for="country">Country</label>
              <input type="text" id="country" name="country" data-testid="customer-country-input" required />
            </div>
          </div>
          <div class="field">
            <label for="account_owner">Account Owner</label>
            <input type="text" id="account_owner" name="account_owner" data-testid="customer-account-owner-input" required />
          </div>
          <div class="actions-row">
            <button type="submit" class="btn" id="customer-form-submit" data-testid="customer-form-submit">Save Customer</button>
            <a class="btn secondary" id="customer-form-cancel" data-testid="customer-form-cancel" href="/customers">Cancel</a>
          </div>
        </form>
      </div>`,
    { loggedIn: true, active: "customers" }
  );
}

export function customerPage(customer: Customer, quotes: Quote[]) {
  const rows = quotes
    .map(
      (q) => html`<tr id="quote-row-${q.id}" data-testid="quote-row" data-quote-ref="${q.ref}">
        <td><a class="link" id="quote-link-${q.id}" data-testid="quote-link" href="/quotes/${q.ref}">${q.ref}</a></td>
        <td>${q.vendor}</td>
        <td>${money(q.total_amount, q.currency)}</td>
        <td><span class="badge ${q.status}">${q.status}</span></td>
      </tr>`
    )
    .join("");

  return layout(
    "Customer",
    html`<h1 id="customer-name" data-testid="customer-name">${customer.name}</h1>
      <p class="muted">${customer.ref_id} · ${customer.industry} · ${customer.country} · Owner: ${customer.account_owner}</p>

      <div class="actions-row">
        <a class="btn" id="new-quote-btn" data-testid="new-quote-btn" href="/quotes/new?customer_id=${customer.ref_id}">New Quote</a>
      </div>

      <h2>Quotes</h2>
      <div class="panel">
        <table id="quotes-table" data-testid="quotes-table">
          <thead>
            <tr>
              <th>Ref</th>
              <th>Vendor</th>
              <th>Total</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody id="quotes-table-body">
            ${raw(rows || `<tr><td colspan="4" class="muted">No quotes yet.</td></tr>`)}
          </tbody>
        </table>
      </div>`,
    { loggedIn: true, active: "customers" }
  );
}

const VENDORS = ["Fortinet", "Cisco", "Palo Alto Networks", "Check Point", "CrowdStrike", "Microsoft", "Veeam", "Zscaler"];
const STATUSES: QuoteStatus[] = ["Draft", "Sent", "Won", "Lost"];
const CURRENCIES: QuoteCurrency[] = ["EUR", "USD", "GBP"];
const PAYMENT_TERMS = ["Due on receipt", "Net 15", "Net 30", "Net 45", "Net 60"];

interface QuoteFormItem {
  sku: string;
  description: string;
  quantity: number;
  unit_price: number;
}

interface QuoteFormPageOptions {
  pageTitle: string;
  heading: string;
  customer: Customer | null;
  customers?: Customer[];
  formAction: string;
  cancelHref: string;
  submitLabel: string;
  initialVendor: string;
  initialStatus: QuoteStatus;
  initialMarginPct: number;
  initialCurrency: QuoteCurrency;
  initialValidUntil: string;
  initialPaymentTerms: string;
  initialItems: QuoteFormItem[];
  products: Product[];
  includeCustomerIdField?: boolean;
  error?: string;
}

// Shared by the "New Quote" and "Edit Quote" pages — same field layout, same
// add/remove line-item grid and live-totals script, different initial values
// and submit target. When `customer` is null (New Quote reached without a
// customer preselected), the customer is picked from a dropdown instead of
// a fixed hidden field.
function quoteFormPage(opts: QuoteFormPageOptions) {
  const vendorOptions = VENDORS.map(
    (v) => `<option value="${v}"${v === opts.initialVendor ? " selected" : ""}>${v}</option>`
  ).join("");
  const statusOptions = STATUSES.map(
    (s) => `<option value="${s}"${s === opts.initialStatus ? " selected" : ""}>${s}</option>`
  ).join("");
  const currencyOptions = CURRENCIES.map(
    (cur) => `<option value="${cur}"${cur === opts.initialCurrency ? " selected" : ""}>${cur}</option>`
  ).join("");
  const termsList = PAYMENT_TERMS.includes(opts.initialPaymentTerms) ? PAYMENT_TERMS : [...PAYMENT_TERMS, opts.initialPaymentTerms];
  const paymentTermsOptions = termsList
    .map((t) => `<option value="${t}"${t === opts.initialPaymentTerms ? " selected" : ""}>${t}</option>`)
    .join("");
  const initialRows = opts.initialItems.map((item) => itemRowHtml(item)).join("");
  const customerOptions = (opts.customers ?? [])
    .map((c) => `<option value="${c.id}">${c.name} (${c.ref_id})</option>`)
    .join("");

  return layout(
    opts.pageTitle,
    html`<h1>${opts.heading}</h1>
      ${opts.customer
        ? html`<p class="muted">for <strong id="quote-customer-name">${opts.customer.name}</strong> (${opts.customer.ref_id})</p>`
        : html`<p class="muted">Select a customer to create a quote for.</p>`}

      ${opts.error ? html`<div class="error" id="quote-form-error" data-testid="quote-form-error">${opts.error}</div>` : ""}

      <form id="quote-form" data-testid="quote-form" method="post" action="${opts.formAction}">
        ${opts.customer
          ? opts.includeCustomerIdField
            ? html`<input type="hidden" name="customer_id" id="customer_id" value="${opts.customer.id}" />`
            : ""
          : html`<div class="panel">
              <div class="field">
                <label for="customer_id">Customer</label>
                <select id="customer_id" name="customer_id" data-testid="quote-customer-select" required>
                  <option value="">Select a customer…</option>
                  ${raw(customerOptions)}
                </select>
              </div>
            </div>`}

        <div class="panel">
          <div class="two-col">
            <div class="field">
              <label for="vendor">Vendor</label>
              <select id="vendor" name="vendor" data-testid="quote-vendor" required>${raw(vendorOptions)}</select>
            </div>
            <div class="field">
              <label for="status">Status</label>
              <select id="status" name="status" data-testid="quote-status" required>${raw(statusOptions)}</select>
            </div>
          </div>
          <div
            class="warn-banner"
            id="won-status-warning"
            data-testid="won-status-warning"
            style="display:${opts.initialStatus === "Won" ? "block" : "none"}"
          >Saving this quote as Won will lock it — it cannot be edited afterward.</div>
          <div class="field" style="max-width:200px">
            <label for="margin_pct">Margin %</label>
            <input type="number" id="margin_pct" name="margin_pct" data-testid="quote-margin" value="${opts.initialMarginPct}" min="0" step="0.1" required />
          </div>
          <div class="two-col">
            <div class="field">
              <label for="currency">Currency</label>
              <select id="currency" name="currency" data-testid="quote-currency" required>${raw(currencyOptions)}</select>
            </div>
            <div class="field">
              <label for="payment_terms">Payment Terms</label>
              <select id="payment_terms" name="payment_terms" data-testid="quote-payment-terms" required>${raw(paymentTermsOptions)}</select>
            </div>
          </div>
          <div class="field" style="max-width:200px">
            <label for="valid_until">Valid Until</label>
            <input type="date" id="valid_until" name="valid_until" data-testid="quote-valid-until" value="${opts.initialValidUntil}" />
            <span class="muted" id="valid-until-hint" data-testid="valid-until-hint">Empty = 30 days from today</span>
          </div>
        </div>

        <h2>Line Items</h2>
        <div class="panel">
          <table id="items-table" class="items-table" data-testid="items-table">
            <thead>
              <tr>
                <th style="width:24%">Product</th>
                <th style="width:12%">SKU</th>
                <th style="width:24%">Description</th>
                <th style="width:8%">Qty</th>
                <th style="width:11%">Unit Price</th>
                <th style="width:12%">Line Total</th>
                <th style="width:9%"></th>
              </tr>
            </thead>
            <tbody id="items-table-body">${raw(initialRows)}</tbody>
          </table>
          <button type="button" class="btn secondary" id="add-row-btn" data-testid="add-row-btn">+ Add line item</button>

          <div class="totals">
            <div class="box">
              <div class="label">Subtotal</div>
              <div class="value" id="subtotal-display" data-testid="subtotal-display">€0.00</div>
            </div>
            <div class="box">
              <div class="label">Total</div>
              <div class="value" id="total-display" data-testid="total-display">€0.00</div>
            </div>
          </div>
        </div>

        <div class="actions-row">
          <button type="submit" class="btn" id="save-quote-btn" data-testid="save-quote-btn">${opts.submitLabel}</button>
          <a class="btn secondary" href="${opts.cancelHref}" id="cancel-btn" data-testid="cancel-btn">Cancel</a>
        </div>
      </form>

      <template id="row-template">${itemRowHtml()}</template>

      <script>${raw(quoteFormScript(opts.products))}</script>`,
    { loggedIn: true, active: "customers" }
  );
}

function itemRowHtml(item?: QuoteFormItem) {
  const sku = item?.sku ?? "";
  const description = item?.description ?? "";
  const quantity = item?.quantity ?? 1;
  const unitPrice = item?.unit_price ?? 0;
  const lineTotal = item ? item.quantity * item.unit_price : 0;
  // The product picker is filled (and the row's product/custom mode decided)
  // client-side by quoteFormScript, so vendor changes can re-scope it.
  return html`<tr class="item-row" data-testid="item-row">
        <td><select class="item-product" data-testid="item-product" aria-label="Product" required><option value="">Select a product…</option></select></td>
        <td><input type="text" name="sku[]" class="item-sku" data-testid="item-sku" value="${sku}" required /></td>
        <td><input type="text" name="description[]" class="item-description" data-testid="item-description" value="${description}" required /></td>
        <td><input type="number" name="quantity[]" class="item-quantity" data-testid="item-quantity" min="1" step="1" value="${quantity}" required /></td>
        <td><input type="number" name="unit_price[]" class="item-unit-price" data-testid="item-unit-price" min="0" step="0.01" value="${unitPrice}" required /></td>
        <td class="item-line-total" data-testid="item-line-total">€${lineTotal.toFixed(2)}</td>
        <td><button type="button" class="btn secondary remove-row-btn" data-testid="remove-row-btn">Remove</button></td>
      </tr>`;
}

export function newQuotePage(customer: Customer | null, customers: Customer[], products: Product[], opts: { error?: string } = {}) {
  return quoteFormPage({
    pageTitle: "New Quote",
    heading: "New Quote",
    customer,
    customers,
    formAction: "/quotes/new",
    cancelHref: customer ? `/customers/${customer.ref_id}` : "/",
    submitLabel: "Save Quote",
    initialVendor: VENDORS[0],
    initialStatus: "Draft",
    initialMarginPct: 15,
    initialCurrency: "EUR",
    initialValidUntil: "",
    initialPaymentTerms: "Net 30",
    initialItems: [],
    products,
    includeCustomerIdField: true,
    error: opts.error,
  });
}

export function editQuotePage(customer: Customer, quote: QuoteWithItems, products: Product[], opts: { error?: string } = {}) {
  return quoteFormPage({
    pageTitle: "Edit Quote",
    heading: `Edit ${quote.ref}`,
    customer,
    formAction: `/quotes/${quote.ref}/edit`,
    cancelHref: `/quotes/${quote.ref}`,
    submitLabel: "Save Changes",
    initialVendor: quote.vendor,
    initialStatus: quote.status,
    initialMarginPct: quote.margin_pct,
    initialCurrency: quote.currency,
    initialValidUntil: quote.valid_until ?? "",
    initialPaymentTerms: quote.payment_terms,
    initialItems: quote.items.map((i) => ({ sku: i.sku, description: i.description, quantity: i.quantity, unit_price: i.unit_price })),
    products,
    error: opts.error,
  });
}

function quoteFormScript(products: Product[]): string {
  const productsByVendor: Record<string, { sku: string; description: string; list_cost: number }[]> = {};
  for (const p of products) (productsByVendor[p.vendor] ??= []).push({ sku: p.sku, description: p.description, list_cost: p.list_cost });
  // < guards against a stray "</script" inside the JSON breaking out of the tag.
  const data = JSON.stringify(productsByVendor).replace(/</g, "\\u003c");
  return `
    (function () {
      var productsByVendor = ${data};
      var CUSTOM = '__custom__';
      var vendorEl = document.getElementById('vendor');
      var tbody = document.getElementById('items-table-body');
      var template = document.getElementById('row-template');
      var subtotalEl = document.getElementById('subtotal-display');
      var totalEl = document.getElementById('total-display');
      var marginEl = document.getElementById('margin_pct');

      var currencyEl = document.getElementById('currency');
      var symbols = { EUR: '€', USD: '$', GBP: '£' };
      function fmt(n) { return (symbols[currencyEl.value] || '€') + n.toFixed(2); }

      function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

      // Mirrors lib/totals.ts: margin applied per line, total = sum of customer lines.
      function recalc() {
        var subtotal = 0;
        var total = 0;
        var margin = parseFloat(marginEl.value) || 0;
        tbody.querySelectorAll('.item-row').forEach(function (row) {
          var qty = parseFloat(row.querySelector('.item-quantity').value) || 0;
          var price = parseFloat(row.querySelector('.item-unit-price').value) || 0;
          var lineTotal = qty * price;
          row.querySelector('.item-line-total').textContent = fmt(lineTotal);
          subtotal += lineTotal;
          total += round2(qty * round2(price * (1 + margin / 100)));
        });
        subtotalEl.textContent = fmt(subtotal);
        totalEl.textContent = fmt(total);
      }

      function esc(s) {
        return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      }
      function catalog() { return productsByVendor[vendorEl.value] || []; }
      function findProduct(sku) {
        return catalog().filter(function (p) { return p.sku === sku; })[0];
      }

      // Product lines lock SKU and description to the catalog entry (cost
      // stays editable); custom lines are free text. Either way the inputs
      // keep the sku[] / description[] form contract.
      function setMode(row, custom) {
        row.querySelector('.item-sku').readOnly = !custom;
        row.querySelector('.item-description').readOnly = !custom;
        row.setAttribute('data-line-mode', custom ? 'custom' : 'product');
      }

      function renderOptions(row, selected) {
        var select = row.querySelector('.item-product');
        select.innerHTML = '<option value="">Select a product…</option>' +
          catalog().map(function (p) {
            return '<option value="' + esc(p.sku) + '">' + esc(p.sku) + ' — ' + esc(p.description) + '</option>';
          }).join('') +
          '<option value="' + CUSTOM + '" data-testid="item-custom-toggle">Custom line…</option>';
        select.value = selected;
      }

      // Decides product vs custom from the row's current values, so lines
      // whose SKU isn't in the selected vendor's catalog (or whose stored
      // description differs from it) are kept untouched as custom lines.
      // Only an explicit "Custom line…" choice survives a vendor change.
      function syncRow(row) {
        var sku = row.querySelector('.item-sku').value;
        var description = row.querySelector('.item-description').value;
        var product = findProduct(sku);
        var explicitCustom = row.hasAttribute('data-custom-explicit');
        if (!explicitCustom && sku === '' && description === '') {
          renderOptions(row, '');
          setMode(row, false);
        } else if (!explicitCustom && product && product.description === description) {
          renderOptions(row, sku);
          setMode(row, false);
        } else {
          renderOptions(row, CUSTOM);
          setMode(row, true);
        }
      }

      function onProductChange(row) {
        var value = row.querySelector('.item-product').value;
        var skuEl = row.querySelector('.item-sku');
        var descriptionEl = row.querySelector('.item-description');
        if (value === CUSTOM) {
          row.setAttribute('data-custom-explicit', '');
          setMode(row, true);
          skuEl.focus();
          return;
        }
        row.removeAttribute('data-custom-explicit');
        var product = findProduct(value);
        skuEl.value = product ? product.sku : '';
        descriptionEl.value = product ? product.description : '';
        if (product) row.querySelector('.item-unit-price').value = product.list_cost;
        setMode(row, false);
        recalc();
      }

      function wireRow(row) {
        row.querySelectorAll('input').forEach(function (input) {
          input.addEventListener('input', recalc);
        });
        row.querySelector('.item-product').addEventListener('change', function () { onProductChange(row); });
        syncRow(row);
        row.querySelector('.remove-row-btn').addEventListener('click', function () {
          row.remove();
          recalc();
        });
      }

      function addRow() {
        var clone = template.content.cloneNode(true);
        tbody.appendChild(clone);
        wireRow(tbody.lastElementChild);
        recalc();
      }

      document.getElementById('add-row-btn').addEventListener('click', addRow);
      vendorEl.addEventListener('change', function () {
        tbody.querySelectorAll('.item-row').forEach(syncRow);
      });
      marginEl.addEventListener('input', recalc);
      currencyEl.addEventListener('change', recalc);

      var statusEl = document.getElementById('status');
      var wonWarningEl = document.getElementById('won-status-warning');
      statusEl.addEventListener('change', function () {
        wonWarningEl.style.display = statusEl.value === 'Won' ? 'block' : 'none';
      });

      var existingRows = tbody.querySelectorAll('.item-row');
      if (existingRows.length === 0) {
        addRow();
      } else {
        existingRows.forEach(wireRow);
        recalc();
      }
    })();
  `;
}

export function quoteDetailPage(customer: Customer, quote: QuoteWithItems) {
  const isWon = quote.status === "Won";
  const isExpired = quote.valid_until !== null && quote.valid_until < new Date().toISOString().slice(0, 10);
  const rows = quote.items
    .map(
      (item) => html`<tr id="quote-item-row-${item.id}" data-testid="quote-item-row">
        <td data-testid="quote-item-sku">${item.sku}</td>
        <td>${item.description}</td>
        <td>${item.quantity}</td>
        <td>${money(item.unit_price, quote.currency)}</td>
        <td>${money(item.line_total, quote.currency)}</td>
        <td data-testid="quote-item-sell-unit-price">${money(item.sell_unit_price, quote.currency)}</td>
        <td data-testid="quote-item-sell-line-total">${money(item.sell_line_total, quote.currency)}</td>
      </tr>`
    )
    .join("");

  return layout(
    "Quote " + quote.ref,
    html`<h1 id="quote-ref" data-testid="quote-ref">${quote.ref}</h1>
      <p class="muted">
        ${customer.name} (${customer.ref_id}) · Vendor: ${quote.vendor} ·
        <span class="badge ${quote.status}" id="quote-status-badge" data-testid="quote-status-badge">${quote.status}</span>
      </p>
      <p class="muted" id="quote-terms" data-testid="quote-terms">
        Currency: <strong id="quote-currency" data-testid="quote-currency">${quote.currency}</strong> ·
        Valid until: <strong id="quote-valid-until" data-testid="quote-valid-until">${quote.valid_until ?? "—"}</strong>
        ${isExpired ? html`<span class="badge Lost" id="quote-expired-badge" data-testid="quote-expired-badge">Expired</span>` : ""} ·
        Payment terms: <strong id="quote-payment-terms" data-testid="quote-payment-terms">${quote.payment_terms}</strong>
      </p>

      ${isWon
        ? html`<div class="locked-banner" id="won-locked-banner" data-testid="won-locked-banner">
            This quote is Won and is locked. It is read-only and cannot be edited.
          </div>`
        : ""}

      <div class="actions-row">
        ${isWon
          ? ""
          : html`<a class="btn" id="edit-quote-btn" data-testid="edit-quote-btn" href="/quotes/${quote.ref}/edit">Edit Quote</a>`}
        <a class="btn secondary" id="download-pdf-btn" data-testid="download-pdf-btn" href="/api/quotes/${quote.ref}/pdf?download=1" rel="noopener">Download PDF</a>
        <a class="btn secondary" id="back-to-customer-btn" data-testid="back-to-customer-btn" href="/customers/${customer.ref_id}">Back to customer</a>
      </div>

      <h2>Line Items</h2>
      <div class="panel">
        <table id="quote-items-table" data-testid="quote-items-table">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Description</th>
              <th>Qty</th>
              <th>Unit Price</th>
              <th>Line Total</th>
              <th>Customer Unit Price</th>
              <th>Customer Line Total</th>
            </tr>
          </thead>
          <tbody>${raw(rows)}</tbody>
        </table>

        <div class="totals">
          <div class="box">
            <div class="label">Subtotal</div>
            <div class="value" id="quote-subtotal" data-testid="quote-subtotal">${money(quote.subtotal, quote.currency)}</div>
          </div>
          <div class="box">
            <div class="label">Margin</div>
            <div class="value" id="quote-margin" data-testid="quote-margin">${quote.margin_pct}%</div>
          </div>
          <div class="box">
            <div class="label">Total</div>
            <div class="value" id="quote-total" data-testid="quote-total">${money(quote.total_amount, quote.currency)}</div>
          </div>
        </div>
      </div>`,
    { loggedIn: true, active: "customers" }
  );
}
