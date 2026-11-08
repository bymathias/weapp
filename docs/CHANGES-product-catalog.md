# Shared product catalog: changes for the PDF guides

Input for updating `docs/WeCPQ-WeSAP-Demo-Scenarios-Guide.pdf`,
`…-Manual-As-Is-Processes-and-Exceptions.pdf` and
`…-Process-Automation-Playbook.pdf` (not generated from this repo). Source
of truth for all figures: `demo/demo-seed-data.json`.

## 1. What changed

**Why:** creating a quote in WeCPQ meant typing SKU, description and cost by
hand, and a quote SKU (vendor part number, e.g. `FG-100F`) only matched a
WeSAP material (`MAT-0001`) when the description strings happened to be
identical. Now:

- **WeCPQ has a product catalog** (`products`, 45 entries): the sales price
  book. It is a **superset** of WeSAP's materials: one product per material
  (40) plus 5 products that are sold but not stocked.
- **WeSAP materials have a `vendor_sku`** (unique), equal to the WeCPQ
  product SKU. This explicit key replaces description matching.
- The WeCPQ quote form picks lines from the catalog (see §4).

No quote total, sales order, price, quantity or credit limit changed. The
customer PO PDFs and demo emails are unchanged (`npm run po:gen` and
`npm run emails:gen` produce byte-identical files).

### Non-stocked catalog products (`material_code: null`)

| SKU | Description | Vendor | Category | List cost |
|---|---|---|---|---|
| FC-247-1Y | FortiCare 24x7 Support (1yr) | Fortinet | Support | 450 |
| PA-TP-1Y | Threat Prevention Subscription (1yr) | Palo Alto Networks | Subscription | 650 |
| PS-DEPLOY | Professional Services - Deployment | Palo Alto Networks | Services | 175 |
| PS-MIGRATE | Deployment & Migration Services | Zscaler | Services | 190 |
| PS-ONBOARD | Onboarding & Training Services | Veeam | Services | 200 |

### Near-twin SKUs, now mapped

Four quote SKUs had a material with slightly different wording. They are
now mapped by key, and the wording was aligned on whichever side no
customer PO PDF prints:

| Quote SKU | Material | Description change |
|---|---|---|
| CS-FAL-XDR | MAT-0005 | Material: "CrowdStrike Falcon Insight XDR License (per endpoint)" → **"CrowdStrike Falcon Insight XDR (annual, per endpoint)"** (pre-seeded SO 1000000004 already carried MAT-0005) |
| CS-FAL-COMPLETE | MAT-0013 | Material: "CrowdStrike Falcon Complete MDR (per endpoint)" → **"CrowdStrike Falcon Complete (per endpoint, annual)"** (the Vertex PO wording) |
| MDE-P2 | MAT-0014 | Material: "Microsoft Defender for Endpoint P2 (per user)" → **"Microsoft Defender for Endpoint P2"** (pre-seeded SO 1000000002 already carried MAT-0014) |
| CP-HARM-EP | MAT-0012 | Quote Q-2026-0020 line: "Check Point Harmony Endpoint (per seat, annual)" → **"Check Point Harmony Endpoint License (per seat)"** (the Apex PO wording) |

Standard prices are unchanged. The catalog `list_cost` follows the seeded
quotes where they differ from the WeSAP standard price: CS-FAL-COMPLETE
85 (standard 110, which is the €110 on the Vertex PO), MDE-P2 12 (24),
CP-HARM-EP 55 (38), ZPA-BIZ-ANN 38 (48).

### Vendor SKUs for the other materials

Materials already used on quotes take the quote SKU (`MAT-0001` FG-100F,
`MAT-0002` C9300-24T, `MAT-0003` PA-440, `MAT-0004` CP-QS1590, …). The 19
materials not on any quote got new part numbers: `MAT-0011` PA-850,
`0018` FCT-EMS-EP, `0019` FML-200F, `0020` ISE-BASE-LIC, `0021` UMB-DNS-ANN,
`0022` DUO-MFA-ANN, `0023` PRISMA-ACC-ANN, `0024` CORTEX-XDR-PRO,
`0025` GP-SUB-ANN, `0026` CP-CG-NETSEC, `0028` CP-MAESTRO-ORCH,
`0031` CS-FAL-CLOUD, `0032` SENTINEL-GB, `0034` INTUNE-USR, `0036` VRO-SKT,
`0037` VCDP-VM, `0038` ZDX-ANN, `0039` ZCP-WKLD, `0040` ZDEC-ANN.

## 2. Mapping rule (quote line → sales order line)

```
quote line sku ──► WeSAP materials.vendor_sku ──► material_code
```

1. `GET /api/materials/by-vendor-sku/{sku}` (WeSAP) returns the material →
   SO line with `material_code` and `quote_sku`.
2. **404**, and `GET /api/products/{sku}` (WeCPQ) is a product of the
   **quote's vendor** → non-stocked line (support, subscription,
   services): SO line kept as text (no `material_code`), with `quote_sku`.
3. **404**, and the SKU is not in the catalog or belongs to **another
   vendor** → **unmatched line**, flagged for a person.

### Scenario check

| Scenario | Lines | Result |
|---|---|---|
| D-10 Meridian Q-2026-0005 | PA-440 → MAT-0003; PA-TP-1Y and PS-DEPLOY are non-stocked Palo Alto products | Clean match, SO straight through. **Guide wording:** the Threat Prevention subscription also stays a text line (it was never a material), not only the services line |
| D-11 Vertex Q-2026-0009 | CS-FAL-COMPLETE → MAT-0013 (price 110 vs 100.30 flagged); FC-247-1Y is a Fortinet product on a CrowdStrike quote | Price mismatch + **one** unmatched line (FortiCare), as in the guide |
| D-12 Ironclad Q-2026-0015 | PA-440 → MAT-0003; PA-TP-1Y text | Unchanged (qty mismatch + credit block) |
| D-13 Northwind Q-2026-0025 | CP-QS1590 → MAT-0004, CP-HARM-EMAIL → MAT-0027 | Unchanged |
| D-20 to D-22 Beacon Q-2026-0023 | CS-FAL-PREV → MAT-0029, CS-FAL-ITP → MAT-0030 | Unchanged |
| D-23 Onyx Q-2026-0021 + 0022 | FG-100F, FS-448E-FPOE, M365-E5-ANN, ENTRA-P2 all map | Unchanged |
| D-16 Kestrel Q-2026-0024 | VBO-M365 → MAT-0035, VONE-SKT → MAT-0015 | Unchanged |
| B-02 Solstice SO 1000000005 | VBR-ENT-PLUS → MAT-0007, PS-ONBOARD text | Unchanged (Blocked (Credit)) |
| Pre-seeded SOs 1000000001…0006 | Stored `material_code`s | All agree with the rule |

## 3. API changes (all additive)

### WeCPQ

- New `GET /api/products?vendor=&q=`: active products, optional exact
  vendor and substring (SKU or description) filters.
- New `GET /api/products/{sku}`: one product, 404 if unknown.
- `Product`: `id`, `sku`, `description`, `vendor`, `category`
  (`Hardware` | `Subscription` | `Support` | `Services`), `list_cost`,
  `active`, `created_at`. WeSAP material codes are **not** exposed.
- Quote create/update is unchanged and still accepts any SKU (custom lines).

### WeSAP

- `Material` gains `vendor_sku`.
- New `GET /api/materials/by-vendor-sku/{sku}`: the material, 404 if none.

## 4. UI changes and UiPath selectors

### WeCPQ quote form

- New first column **Product** on every line: `<select>`
  `data-testid="item-product"` (class `item-product`, no `name`), options
  `"<SKU> — <description>"` for the quote's vendor, then **Custom line…**
  (`data-testid="item-custom-toggle"`, value `__custom__`).
- Picking a product fills SKU, description and unit cost; SKU and
  description become read-only. Unit cost stays editable.
- **Custom line…** makes SKU and description free text.
- Changing **Vendor** re-scopes all lines. Product lines not in the new
  vendor's catalog become custom lines with their values kept (and come
  back if the vendor is switched back).
- Editing a quote: lines whose SKU isn't in the vendor's catalog open as
  custom lines, unchanged.
- Rows carry `data-line-mode="product" | "custom"`.
- **Unchanged:** form field names `sku[]`, `description[]`, `quantity[]`,
  `unit_price[]` and the selectors `item-row`, `item-sku`,
  `item-description`, `item-quantity`, `item-unit-price`,
  `item-line-total`, `remove-row-btn`, `add-row-btn`.
- **Bots that type into `item-sku` / `item-description`** must first pick
  **Custom line…** in `item-product` (product lines are read-only), or
  instead pick the product and only set `item-quantity`. A new row needs a
  product or **Custom line…** chosen before the form can be saved.
- New **Products** page (`/products`, nav `nav-products`): read-only
  catalog, filters `product-vendor-filter` and `product-search-input`
  (`product-search-submit`), rows `product-row` (`data-sku`) with cells
  `product-sku`, `product-description`, `product-vendor`,
  `product-category`, `product-list-cost`.

### WeSAP

- New **Materials** page (`/materials`, nav `nav-materials`): rows
  `material-row` (id `material-row-MAT-0001`), cells `material-code`,
  `material-vendor-sku`, `material-description`, `material-vendor`,
  `material-standard-price`, `material-stock-qty`.
- Purchase order form: material dropdown labels are now
  `MAT-0001 — FortiGate 100F Firewall Appliance (FG-100F)` (vendor SKU
  appended; values unchanged). Selectors that match the full label text
  need updating; prefix matches still work.

## 5. Database / deployment

Fresh installs: `schema.sql` + `seed.sql` already include everything. To
upgrade the deployed databases without a reseed:

```sh
# WeCPQ (from wecpq/): create + load products, align the Q-2026-0020 line
npx wrangler d1 execute wecpq --remote --file=./migrations/0002_add_products.sql
#   or from the repo root: npm run db:migrate-products:remote -w wecpq

# WeSAP (from wesap/): add materials.vendor_sku, backfill all 40, unique index, align 3 descriptions
npx wrangler d1 execute wesap --remote --file=./migrations/0006_add_material_vendor_sku.sql
#   or from the repo root: npm run db:migrate-material-vendor-sku:remote -w wesap
```

Both migrations give the same `products` / `vendor_sku` data as a fresh
seed (checked against a DB loaded from the previous seed). `0002` is
re-runnable (it reloads the catalog); `0006` is not (`ADD COLUMN`).
`npm run reset` afterwards is optional: `reset.sql` now also clears and
reloads `products`.

`wecpq/migrations/0002_add_products.sql` is generated by `npm run seed:gen`.
Edit `demo/demo-seed-data.json`, not the SQL.
