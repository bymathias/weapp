# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

WeCPQ is a Configure-Price-Quote demo app on Cloudflare Workers (Hono + D1),
built specifically to be automated: a server-rendered UI with stable
`id`/`name`/`data-testid` attributes for UI automation tools (e.g. UiPath),
and a bearer-protected REST API documented with OpenAPI/Swagger for
API-based automation.

## Commands

```sh
npm run dev                 # wrangler dev (Miniflare) on :8787
npm run typecheck           # tsc --noEmit
npm run db:migrate:local    # drop/recreate schema against local D1
npm run db:seed:local       # load seed.sql (15 customers, 25 quotes, 45 products) into local D1
npm run db:migrate:remote   # same, against the deployed D1 database
npm run db:seed:remote
npm run deploy               # wrangler deploy
```

There is no test suite. `wrangler dev --ip 127.0.0.1` if IPv6 binding fails
in the environment.

Local dev requires running migrate + seed once before `npm run dev` — the
local D1 database is empty otherwise. Re-running migrate drops and recreates
all tables (seed data is deterministic, so this is always safe to re-run).

Local credentials (`.dev.vars`, copied from `.dev.vars.example`): UI login
`admin`/`demo123`; OAuth client-credentials `wecpq-demo-client`/
`wecpq-demo-secret`.

## Architecture

Single Hono app (`src/index.ts`) mounting three routers, in this order:

1. `oauthRouter` (`src/api/oauth.ts`) — `POST /oauth/token`, public.
2. `apiRouter` (`src/api/router.ts`) — `OpenAPIHono` under `/api`, bearer-only
   (`requireBearerAuth`, `src/lib/bearer.ts`). Also serves `/openapi.json`
   and `/api-docs` (Swagger UI).
3. `uiRouter` (`src/ui/router.ts`) — server-rendered pages, mounted last so
   `/login` stays reachable before its own blanket `requireUiAuth` middleware
   (`uiRouter.use("/*", ...)`) locks the rest of the tree.

Order matters: oauth/api routes are registered before `uiRouter`'s
catch-all auth so they're never accidentally shadowed by it.

**Two independent auth mechanisms, one exception**: UI auth is a signed
session cookie (`src/lib/session.ts`, HMAC via `SESSION_SECRET`); API auth
is a stateless bearer token (`src/lib/token.ts`, 1-hour TTL, same
`SESSION_SECRET` for signing). The one place they cross is
`GET /api/quotes/:ref/pdf` — route-specific middleware in `api/router.ts`
accepts a logged-in browser's session cookie there (for the UI's "Download
PDF" button) in addition to the bearer token, by pre-setting
`c.set("apiClientId", "ui-session")` before `requireBearerAuth` runs, which
then no-ops if `apiClientId` is already set.

**Business rules are computed server-side only**, in `src/lib/totals.ts`,
and called from both the UI form handler and the API handler so the two
surfaces can't drift:
- `line_total = quantity * unit_price` (cost)
- `subtotal = sum(line_total)` (cost subtotal, internal only)
- `sell_unit_price = round2(unit_price * (1 + margin_pct / 100))` and
  `sell_line_total = round2(quantity * sell_unit_price)` — customer prices,
  computed on read (not stored)
- `total_amount = sum(sell_line_total)` — so customer lines always add up
  to the total. The quote PDF (customer-facing) shows only customer prices
  and the total, never cost or margin.
- Client-sent totals are always ignored/recomputed.
- A quote with `status = "Won"` is locked: `updateQuote` in
  `src/db/queries.ts` throws `Error("won_locked")`, which the UI router
  catches and redirects, and the API router catches and turns into `409`.
  The one way out is `POST /api/demo/quotes/{ref}/reset` (`resetQuoteToSeed`),
  which restores a seeded quote from `demo/demo-seed-data.json` (imported
  directly into the Worker bundle) so lab students can rerun a Won test.

**Data layer** (`src/db/queries.ts`) is the only place that touches D1
directly; it also owns quote-ref generation (`Q-<year>-<seq>`, in
`totals.ts`'s `nextQuoteRef`) and the totals computation on create/update.
Types for `Customer`/`Quote`/`QuoteItem`/`QuoteWithItems`/`Product` live
in `src/types.ts`, mirrored by zod schemas in `src/api/schemas.ts` for the
OpenAPI surface.

**Products** (`products` table, `GET /api/products`) are the sales price
book. `quote_items` deliberately has no foreign key to them: lines snapshot
`sku`/`description`, so custom lines and catalog changes never break a
quote. WeSAP's `material_code` is not stored here; the link to a WeSAP
material is the SKU (`materials.vendor_sku` there). `scripts/gen-seed.mjs`
also writes `migrations/0002_add_products.sql` and fails if a quote SKU is
missing from the catalog or its description differs.

**UI rendering** (`src/ui/pages.ts`, `src/ui/layout.ts`) uses Hono's
`html` template tag — no client framework. Every interactive element
carries both a stable `id` and a `data-testid` attribute; when adding UI,
follow the existing naming convention (e.g. `data-testid="quote-status-badge"`)
since that's the whole point of this app. Line-item rows in the quote
form are client-side add/remove via a `<template>` element
(`#row-template`) — see the inline script in `pages.ts`. Each row has a
product select (`item-product`) filled client-side from the catalog JSON
embedded in that script, scoped to the selected vendor; picking a product
fills the `sku[]`/`description[]`/`unit_price[]` inputs, "Custom line…"
(`item-custom-toggle`) makes them free text, and lines not in the vendor's
catalog are shown as custom. The submitted form contract is unchanged, and
the server accepts any SKU.

**PDF generation** (`src/pdf.ts`) uses `pdf-lib` directly (no headless
browser, since Workers can't run one).

## Environment / secrets

The repo is public. `wrangler.toml` `[vars]` holds only non-secret values
(`UI_USERNAME`, `OAUTH_CLIENT_ID`). `SESSION_SECRET`, `UI_PASSWORD` and
`OAUTH_CLIENT_SECRET` come from `.dev.vars` locally and from
`wrangler secret put` when deployed — never add them to `[vars]`.
