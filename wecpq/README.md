# WeCPQ

A Configure-Price-Quote demo app built on Cloudflare Workers, Hono, and D1.
It exists to be automated: a clean server-rendered UI with stable
`id`/`name`/`data-testid` attributes for UI automation (e.g. UiPath), and a
bearer-protected REST API documented with OpenAPI/Swagger for API-based
automation.

## Stack

- Cloudflare Workers + [Hono](https://hono.dev)
- Cloudflare D1 (SQLite)
- `pdf-lib` for PDF generation (no headless browser)
- `@hono/zod-openapi` + Swagger UI for API docs

## Credentials

Local defaults (from `.dev.vars.example`):

| Surface | Values |
|---|---|
| UI login (`/login`) | `admin` / `demo123` |
| API OAuth2 client credentials (`POST /oauth/token`) | `client_id=wecpq-demo-client`, `client_secret=wecpq-demo-secret` |

`UI_USERNAME` and `OAUTH_CLIENT_ID` are plain `[vars]` in `wrangler.toml`.
`SESSION_SECRET`, `UI_PASSWORD` and `OAUTH_CLIENT_SECRET` are secrets: read
from `.dev.vars` locally (gitignored) and set with `wrangler secret put` on the
deployed Worker, so the deployed values never appear in this repo.

## Project layout

```
schema.sql          D1 table definitions (full schema, fresh installs)
seed.sql             deterministic demo data (15 customers, 25 quotes, 45 products)
migrations/          additive migrations for an existing DB (schema.sql
                       already has the result for fresh installs)
src/
  index.ts           app entrypoint — mounts oauth, api, ui routers
  types.ts            shared Env/domain types
  lib/                totals math, session cookies, bearer tokens
  db/queries.ts        D1 access layer (also computes totals server-side)
  api/                 zod-openapi routes, schemas, /oauth/token
  ui/                  server-rendered pages (login, dashboard, customer, quote, products)
  pdf.ts               pdf-lib quote PDF generation
```

## Local development

Install dependencies and create your local secrets file:

```sh
npm install
cp .dev.vars.example .dev.vars
```

Create the local D1 database and load schema + seed data:

```sh
npm run db:migrate:local
npm run db:seed:local
```

Run the dev server:

```sh
npm run dev
```

This starts `wrangler dev` (Miniflare) on `http://localhost:8787`. Log in at
`/login` with `admin` / `demo123`.

> If `wrangler dev` needs to bind IPv6 and your environment doesn't support
> it, run `wrangler dev --ip 127.0.0.1` instead.

## Deploying to Cloudflare

1. Create the D1 database in your Cloudflare account:

   ```sh
   npx wrangler d1 create wecpq
   ```

   Copy the returned `database_id` into `wrangler.toml` under
   `[[d1_databases]]` (replace `REPLACE_WITH_YOUR_D1_DATABASE_ID`).

2. Apply schema and seed data to the remote database:

   ```sh
   npm run db:migrate:remote
   npm run db:seed:remote
   ```

3. Set the secrets (use strong random values, not the local defaults):

   ```sh
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put UI_PASSWORD
   npx wrangler secret put OAUTH_CLIENT_SECRET
   ```

4. Deploy:

   ```sh
   npm run deploy
   ```

## GitHub → Cloudflare auto-deploy

1. Push this repo to GitHub.
2. In the Cloudflare dashboard: **Workers & Pages → Create → Workers →
   Connect to Git**, pick the repo/branch.
3. Build command: `npm install` (Wrangler deploy is handled by Cloudflare's
   Workers Builds integration using `wrangler.toml`).
4. Add the D1 binding in the Cloudflare dashboard build settings if it isn't
   picked up automatically from `wrangler.toml`.
5. Every push to the connected branch redeploys automatically.

## API usage

1. Get a bearer token:

   ```sh
   curl -X POST http://localhost:8787/oauth/token \
     -d grant_type=client_credentials \
     -d client_id=wecpq-demo-client \
     -d client_secret=wecpq-demo-secret
   ```

2. Call the API with it:

   ```sh
   curl http://localhost:8787/api/customers \
     -H "Authorization: Bearer <access_token>"
   ```

3. Explore/try endpoints interactively at `/api-docs` (Swagger UI); the raw
   spec is at `/openapi.json` — point a UiPath connector generator at it.

Tokens expire after 1 hour.

### Quote fields

- Quotes carry `currency` (`EUR` | `USD` | `GBP`, default `EUR`),
  `valid_until` (ISO date; new quotes default to created date + 30 days)
  and `payment_terms` (default `Net 30`). All three are optional on
  `POST /api/customers/{refId}/quotes` and `PUT /api/quotes/{ref}` (on
  `PUT`, omitted fields keep their current value) and always returned.
- Quote items additionally return the computed customer prices
  `sell_unit_price` and `sell_line_total` (see Business rules).

### Products

The product catalog is the sales price book the quote form picks lines
from: `sku` (vendor part number, unique), `description`, `vendor` (one of
the eight quote vendors), `category` (`Hardware` | `Subscription` |
`Support` | `Services`), `list_cost` (cost price, the default
`unit_price` of a quote line) and `active`.

- `GET /api/products?vendor=Fortinet&q=forti` — active products; both
  filters optional (`vendor` exact, `q` substring of SKU or description).
- `GET /api/products/{sku}` — one product, `404` if unknown.

Quote lines **snapshot** SKU and description (no foreign key to
`products`), so a quote can carry custom lines that are not in the
catalog, and catalog changes never alter existing quotes. WeCPQ does not
know WeSAP material codes; the link is the SKU (WeSAP
`materials.vendor_sku`).

### Quote PDF

`GET /api/quotes/{ref}/pdf` returns the customer-facing quote: header
with currency, valid until and payment terms; one row per line with the
**customer** unit price and line total; only the **Total**. Long SKUs and
descriptions wrap inside the row and long quotes paginate (table header
repeated, totals after the last line, "Quote <ref> · Page n of N" on every
page) — nothing is truncated or omitted. Add `?download=1` to get
`Content-Disposition: attachment` (default is `inline`); the UI's
**Download PDF** button uses it.

### Demo reset (labs)

`POST /api/demo/quotes/{ref}/reset` puts one **seeded** quote back exactly
as `demo/demo-seed-data.json` defines it (header and lines), even when it is
Won. Several lab students can then rerun a test that sets the same quote Won
(for example D-10 on `Q-2026-0005`) without a full `npm run reset`. Bearer
token required, like every other API call. Quotes created after seeding
return `404`. Demo use only: the Won lock still applies to `PUT`.

## Quote form

Each line item has a **Product** select (`data-testid="item-product"`)
scoped to the quote's vendor. Picking a product fills SKU, description and
unit cost (SKU and description become read-only; the cost stays
editable). The last option, **Custom line…**
(`data-testid="item-custom-toggle"`), switches the line to free-text SKU
and description for ad-hoc services.

- Changing the quote vendor re-scopes every line: product lines whose SKU
  isn't in the new vendor's catalog turn into custom lines with their values
  kept, and turn back if the vendor is switched back. An explicit **Custom
  line…** choice stays custom.
- When editing, a line whose SKU isn't in the vendor's catalog (or whose
  stored description differs from it) opens as a custom line, unchanged.
- The submitted form is unchanged: `sku[]`, `description[]`,
  `quantity[]`, `unit_price[]`; the product select has no `name`. The
  server accepts any SKU (unknown = custom line) and recomputes all totals.
- Existing selectors (`item-row`, `item-sku`, `item-description`,
  `item-quantity`, `item-unit-price`, `item-line-total`, `remove-row-btn`,
  `add-row-btn`) are unchanged. Rows carry
  `data-line-mode="product" | "custom"`.

`/products` (nav **Products**, `nav-products`) lists the catalog read-only,
filterable by vendor (`product-vendor-filter`) and text
(`product-search-input`); rows are `product-row` with `data-sku`.

## Adding WeCPQ as a UiPath connector

UiPath Automation Cloud's **Integration Service** can build a custom
connector directly from WeCPQ's OpenAPI spec (`/openapi.json`), since it
already documents every endpoint and declares the OAuth2 client-credentials
security scheme.

1. Automation Cloud → **Integration Service** → **Connectors** → **Create
   Custom Connector**, and import the OpenAPI spec — either upload the file
   or point it at `https://<your-deployment>/openapi.json` (e.g.
   `https://wecpq.wtld.me/openapi.json`). Integration Service
   parses the paths/schemas and generates connector actions automatically.
2. **Override the base URL**: the spec declares `servers: [{ url: "/" }]`
   (relative, since it's meant to resolve against whatever host serves it).
   UiPath needs an absolute URL, so set it explicitly to your deployment's
   origin, e.g. `https://wecpq.wtld.me`.
3. **Auth** — choose connection type **OAuth 2.0 – Client Credentials**
   (built into UiPath):
   - Token URL: `https://<your-deployment>/oauth/token`
   - Client ID: `wecpq-demo-client`
   - Client Secret: the deployed `OAUTH_CLIENT_SECRET`

   This matches `POST /oauth/token` exactly (standard `client_credentials`
   grant, returns `{access_token, token_type, expires_in}`). UiPath fetches
   and auto-refreshes tokens on its own — no manual handling of the 1-hour
   TTL needed.
4. Test each generated action in the connector's test panel (list/create
   customers, create/update quotes, download PDF, etc.).
5. Once published, the actions are usable from Studio/Studio Web activities,
   or as triggers/actions in Integration Service-driven automations.

## Business rules

- `line_total = quantity * unit_price` (cost)
- `subtotal = sum(line_total)` (cost subtotal, internal only)
- `sell_unit_price = round2(unit_price * (1 + margin_pct / 100))`,
  `sell_line_total = round2(quantity * sell_unit_price)` (customer prices,
  computed on read)
- `total_amount = sum(sell_line_total)`, so customer lines always add up to
  the total
- All totals are computed server-side on create/update — client-sent totals
  are ignored.
- A quote with `status = "Won"` is locked: the UI shows it read-only with a
  "locked" banner, and `PUT /api/quotes/:ref` returns `409` while it's Won.

## Seed data

`seed.sql` creates 15 fictional IT-sector customers (`CUST-0001`…`CUST-0015`)
and 27 quotes (`Q-2026-0001`…`Q-2026-0027`) spanning all four statuses,
including several Won quotes (to demo the lock), quotes with multiple
line items, and the Sent quotes the PO scenarios order against (the
multi-PO quotes Q-2026-0021…0024, including the expired Q-2026-0024, and
the N:N quotes Q-2026-0026 / 0027), plus 45 catalog products: one per WeSAP material
(40) and 5 non-stocked SKUs (FortiCare support, Threat Prevention
subscription, three professional-services SKUs). It is generated from
`demo/demo-seed-data.json` (`npm run seed:gen`), which fails if a quote
line SKU is missing from the catalog or its description differs. Re-running `db:migrate:local`/`remote` drops and recreates the
schema, so re-seeding always yields the same data.
