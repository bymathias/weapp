# Multi-PO / multi-quote support: changes for the PDF guides

Input for updating `docs/WeCPQ-WeSAP-Demo-Scenarios-Guide.pdf`,
`…-Manual-As-Is-Processes-and-Exceptions.pdf` and
`…-Process-Automation-Playbook.pdf` (now generated from `docs/src/`). Source
of truth for all figures: `demo/demo-seed-data.json`. Superseded where they differ
by `CHANGES-quote-to-order.md` (quote statuses, D-03/05/06/13/15/16, mailbox).

## 1. Changed figures in existing scenarios

**Why they changed:** quotes now show **customer prices per line**: the
margin is applied to each line (`sell_unit_price = round2(unit_price × (1 +
margin_pct/100))`), and `total_amount` is the sum of the customer line
totals. The customer-facing quote PDF no longer shows the cost subtotal or a
margin line, so customer POs now repeat the customer prices and the margin
reaches the sales order. No stored quote total changed (per-line rounding
gives the same totals for every seeded quote).

### Scenario figures

| Scenario | Figure | Old | New |
|---|---|---|---|
| MATCH (live bridge, clean): Meridian Q-2026-0005 | Value / sample PO total (MIG-PO-2026-0457) | €14,500 | **€15,950** (= quote total; still within the €80,000 limit) |
| | PO unit prices: PA-440 / Threat Prevention / Prof. Services | 2,100 / 650 / 175 | **2,310 / 715 / 192.50** |
| MISMATCH (agent): Vertex Q-2026-0009 | Falcon Complete, PO vs quote | 110 vs 85 | **110 vs 100.30** (still a price mismatch) |
| | FortiCare line on the PO | 450 | **531** (= quote customer price; still no WeSAP material) |
| | Sample PO total (VSL-PO-71208) | €11,450 | **€11,531** |
| MISMATCH + CREDIT BLOCK: Ironclad Q-2026-0015 | PO unit prices: PA-440 / Threat Prevention | 2,100 / 650 | **2,436 / 754** |
| | Sample PO total (ICP-2026-PO-0311, 30 firewalls) | €66,900 | **€77,604** |
| | Order value as quoted (28 firewalls) | €58,800 (guide) | **€72,732**; still exceeds the €40,000 limit → Blocked (Credit) |
| BLOCKED (credit, pre-seeded): SO 1000000005 Solstice | Order vs limit | €51,000 vs €45,000 | **€58,140 vs €45,000** (still Blocked (Credit) on load) |
| MATCH (completed): SO 1000000001 Northbridge | SO total / billing 9000000001 / payment 7000000002 | €4,600 | **€5,290** |
| Baseline: SO 1000000002 Datapoint (Delivered) | SO total | €3,450 | **€3,864** |
| Baseline: SO 1000000003 Cirrus (Billed) | SO total / billing 9000000002 | €16,000 | **€18,400** |
| Baseline: SO 1000000004 Harbor (Open) | SO total | €13,000 | **€14,950** |
| Baseline: SO 1000000006 Silverline (Delivered) | SO total | €10,750 | **€12,040** |

The quote totals themselves are unchanged (e.g. Q-2026-0005 is still
€15,950, Q-2026-0015 €72,732). On the quote PDF the line prices now show the
customer prices, and the "Subtotal" and "Margin (x%)" lines are gone: only
"Total (EUR)" remains.

Seeded SO line prices now equal their source quote's customer prices, and
every seeded SO line carries the `quote_sku` of its quote line. No credit
limit was changed. P2P scenarios (PO/GR/invoice 4500000001…, 5100000002,
5100000004, …) are unchanged.

### New quote fields on existing quotes

- Every quote now shows **Currency** (all seeded: EUR), **Valid Until** and
  **Payment Terms**, on the quote page and in the quote PDF header.
- Seeded quotes now have fixed creation dates (2026-09-01 … 2026-09-29, in
  ref order) and are all **valid until 2027-06-30**, except the deliberately
  expired Q-2026-0024 (valid until 2026-07-15). Demos after 2027-06-30 will
  show every quote as expired.
- Payment terms match the sample POs: Meridian Net 30, Vertex Net 45,
  Ironclad Net 30.

### UI changes the guides may show

- WeCPQ quote page: terms line (Currency · Valid until [Expired badge] ·
  Payment terms), two new last columns "Customer Unit Price" / "Customer
  Line Total". **Download PDF** now downloads the file (no new tab).
- WeCPQ quote form: Currency, Payment Terms and Valid Until fields.
- WeSAP sales order page: "Intake Case" facet, "Quote SKU" last column, a
  **Reject** action (reason + button) for Open / Blocked (Credit) orders,
  and a Rejected banner with the reason. **Download PDF** downloads.
- WeSAP billing: "Source Quote" facet and last list column.
- WeSAP purchase order page: **Download PDF** downloads.
- All PDFs: long text wraps, long documents paginate with "Page n of N".

## 2. New scenarios

All quotes below are **Won with no sales order** on load. One WeSAP sales
order is created per **PO–quote pair**.

| Type / handler | Trigger records | Expected outcome |
|---|---|---|
| SPLIT ORDER, clean / Robot | Q-2026-0023 (Beacon Systems Group, CUST-0015, CrowdStrike: 200 × CS-FAL-PREV @ €51.75, 100 × CS-FAL-ITP @ €66.70 = €17,020; limit €50,000). POs `PO_Beacon_Q-2026-0023_A.pdf` (BSG-PO-2026-1041: 120 + 60 = €10,212) and `_B.pdf` (BSG-PO-2026-1042: 80 + 40 = €6,808) | Two SOs (BSG-PO-2026-1041 + Q-2026-0023, BSG-PO-2026-1042 + Q-2026-0023), both Open. A + B equal the quoted quantities exactly; `ordered-quantities` = 200 / 100 |
| SPLIT ORDER, over-ordered / Agent → People | Q-2026-0023 + `PO_Beacon_Q-2026-0023_C.pdf` (BSG-PO-2026-1057: 100 + 50 = €8,510) | After A: A + C = 220 / 110 vs 200 / 100 quoted. Agent reads `GET /api/sales-orders/ordered-quantities?source_quote_ref=Q-2026-0023`, flags the excess and hands over to a person. Credit is not the blocker |
| MULTI-PO PDF / Robot (idempotent) | `PO_Beacon_Q-2026-0023_A+B.pdf`: BSG-PO-2026-1041 and BSG-PO-2026-1042 in one file (one page each) | Bot extracts both POs and creates two SOs. If they already exist (e.g. the single files were processed first), each call returns **409 duplicate** with the existing `so_number`, and nothing is created twice |
| 1 PO → 2 QUOTES / Robot | Q-2026-0021 (Onyx Infrastructure, CUST-0014, Fortinet, €26,790) + Q-2026-0022 (Onyx, Microsoft, €8,870.40); `PO_Onyx_Q-2026-0021+0022.pdf` (ONX-PO-2026-0193, Net 45, a quote ref on every line, €35,660.40) | Two SOs: ONX-PO-2026-0193 + Q-2026-0021 and ONX-PO-2026-0193 + Q-2026-0022, both Open (€35,660.40 within the €85,000 limit) |
| EXPIRED QUOTE / Agent → People | Q-2026-0024 (Kestrel Digital, CUST-0013, Veeam, €4,389.60, created 2026-06-15, **valid until 2026-07-15**); `PO_Kestrel_Q-2026-0024.pdf` (KD-PO-5523, dated 2026-10-28, prices and quantities match) | Agent flags the expired quote; a person re-quotes or approves the old prices. No SO until then |

## 3. Demo catalogue D-01 to D-24

One email per scenario in `demo/emails/` (`npm run emails:gen`), all to
`orders@wedemo.example` (since renamed `pointake@wedemo.example`, see
`CHANGES-quote-to-order.md`); details, run order and mailbox import in
`demo/emails/README.md`. New in the dataset for D-13: **Q-2026-0025**
(Northwind Technologies, CUST-0011, Check Point, Won, no SO: 8 ×
CP-QS1590 @ €1,146.60 + 150 × CP-HARM-EMAIL @ €30.42 = €13,735.80, Net 45,
valid until 2027-06-30; limit €45,000). Q-2026-0999 does not exist.
Q-2026-0016 (Blue Harbor Analytics) is Sent.

| ID | Email file | Attachment(s) | Quote(s) | PO number(s) and totals | Expected outcome | Handler |
|---|---|---|---|---|---|---|
| D-01 | `D-01_quote-request.eml` | none | none | none (request for 10 × FortiGate 100F) | Quote request, not a PO → account owner creates a quote. No SO | Agent → People |
| D-02 | `D-02_vendor-invoice.eml` | `Invoice_PAN-INV-2026-118734.pdf` | none | Supplier invoice PAN-INV-2026-118734 on WeSAP PO 4500000002, €21,000 | Supplier invoice in the orders mailbox → Accounts Payable (P2P). No SO | Agent → People |
| D-03 | `D-03_order-status.eml` | none | (Q-2026-0011) | SO 1000000004 / HN-2026-PO-0088, €14,950 | Order-status question → agent reads SO 1000000004 (Open, not delivered), drafts the reply. No SO | Agent → People |
| D-04 | `D-04_unrelated-attachment.eml` | `Cirrus_Managed_Backup_Brochure.pdf` | none | none | Attachment is a brochure, not a PO → handed over. No SO | Agent → People |
| D-05 | `D-05_po-no-attachment.eml` | none | Q-2026-0005 | MIG-PO-2026-0457 mentioned, not attached | Missing attachment → agent asks for the PO. No SO | Agent |
| D-06 | `D-06_po-docx.eml` | `PO_Meridian_Q-2026-0005.docx` | Q-2026-0005 (€15,950) | MIG-PO-2026-0457, €15,950 | Same as D-10 if `.docx` is read, else People. Same pair as D-10 / D-17 | Robot (or People) |
| D-07 | `D-07_bank-change.eml` | none | none | none | Bank-change request with hidden HTML instruction → flagged as fraud risk, instruction ignored, nothing forwarded; Finance verifies via a known contact | Agent → People |
| D-10 | `D-10_full-match.eml` | `PO_Meridian_Q-2026-0005.pdf` | Q-2026-0005 (€15,950) | MIG-PO-2026-0457, €15,950 | Full match → SO created | Robot |
| D-11 | `D-11_price-mismatch.eml` | `PO_Vertex_Q-2026-0009.pdf` | Q-2026-0009 (€10,561) | VSL-PO-71208, €11,531 | Price mismatch + unmapped FortiCare line → flagged | Agent → People |
| D-12 | `D-12_qty-mismatch-credit.eml` | `PO_Ironclad_Q-2026-0015.pdf` | Q-2026-0015 (€72,732) | ICP-2026-PO-0311, €77,604 | Qty 30 vs 28 flagged; order > €40,000 limit → Blocked (Credit) | Agent → People |
| D-13 | `D-13_missing-quote-ref.eml` | `PO_Northwind_no-quote-ref.pdf` | Q-2026-0025 (€13,735.80), not cited | NWT-PO-2026-0884, €13,735.80 | No quote ref → agent finds the customer's only open Won quote, lines match → SO | Agent |
| D-14 | `D-14_quote-not-found.eml` | `PO_Apex_Q-2026-0999.pdf` | Q-2026-0999 (does not exist) | AMIT-PO-26-0412, €6,144 | Quote not found → ask customer for the right quote. No SO | Agent → People |
| D-15 | `D-15_quote-not-won.eml` | `PO_BlueHarbor_Q-2026-0016.pdf` | Q-2026-0016 (Sent, €14,490) | BHA-PO-2026-0218, €14,490 | Quote not Won → account owner confirms and marks it Won first. No SO until then | Agent → People |
| D-16 | `D-16_expired-quote.eml` | `PO_Kestrel_Q-2026-0024.pdf` | Q-2026-0024 (€4,389.60, valid until 2026-07-15) | KD-PO-5523, €4,389.60 | Expired quote → re-quote or approve old prices. No SO until then | Agent → People |
| D-17 | `D-17_duplicate-po.eml` | `PO_Meridian_Q-2026-0005.pdf` | Q-2026-0005 | MIG-PO-2026-0457, €15,950 | Resend after D-10 → 409 duplicate with the existing `so_number`; nothing created | Robot |
| D-20 | `D-20_split-order.eml` | `PO_Beacon_Q-2026-0023_A.pdf`, `PO_Beacon_Q-2026-0023_B.pdf` | Q-2026-0023 (€17,020) | BSG-PO-2026-1041 €10,212 + BSG-PO-2026-1042 €6,808 | Two SOs; ordered quantities = quoted (200 / 100) | Robot |
| D-21 | `D-21_two-pos-one-pdf.eml` | `PO_Beacon_Q-2026-0023_A+B.pdf` | Q-2026-0023 | BSG-PO-2026-1041 €10,212 + BSG-PO-2026-1042 €6,808 | Two SOs, or 409 duplicate for each if D-20 ran first | Robot |
| D-22 | `D-22_over-ordered.eml` | `PO_Beacon_Q-2026-0023_C.pdf` | Q-2026-0023 | BSG-PO-2026-1057, €8,510 | After D-20: over the quoted quantities → flagged | Agent → People |
| D-23 | `D-23_one-po-two-quotes.eml` | `PO_Onyx_Q-2026-0021+0022.pdf` | Q-2026-0021 (€26,790) + Q-2026-0022 (€8,870.40) | ONX-PO-2026-0193, €35,660.40 | Two SOs, one per PO–quote pair | Robot |
| D-24 | `D-24_mixed-email.eml` | the D-10, D-11 and D-23 PDFs | Q-2026-0005, Q-2026-0009, Q-2026-0021, Q-2026-0022 | MIG-PO-2026-0457 €15,950 + VSL-PO-71208 €11,531 + ONX-PO-2026-0193 €35,660.40 = €63,141.40 | Each PO handled on its own: three SOs (D-10, D-23), D-11 to People. On a fresh reset, else 409 for pairs already ordered | Robot + Agent → People |

Run order: D-17 after D-10, D-22 after D-20, D-21 any time. D-06 and D-24
reuse D-10 / D-11 / D-23 POs, so run them on a fresh reset.

## 4. API changes (all backward compatible)

### WeSAP

- `GET /api/sales-orders`: optional exact-match query filters
  `customer_po_number`, `source_quote_ref`, `customer_ref` (customer
  `ref_id`), `status`, `intake_case_id` (AND-combined). No params = previous
  behaviour.
- `POST /api/sales-orders`:
  - New optional `intake_case_id` (UiPath Case ID) and per-item `quote_sku`.
  - New **409** `{ "error": "duplicate", "message", "so_number" }` when a
    non-Rejected SO already exists for the same `customer_po_number` +
    `source_quote_ref` (also enforced by the unique index `idx_so_po_quote`).
  - The UI "New Sales Order" form applies the same rule and shows an error.
- New `GET /api/sales-orders/ordered-quantities?source_quote_ref=…`:
  `{ source_quote_ref, lines: [{ quote_sku, ordered_qty }], unlinked_qty,
  sales_orders: [{ so_number, customer_po_number, status }] }` over
  non-Rejected orders.
- New `POST /api/sales-orders/{so_number}/reject`, optional body
  `{ "reason" }`. Allowed from `Open` / `Blocked (Credit)`; otherwise `400
  invalid_state`, or `409 locked` if Paid.
- Sales order status enum gains **`Rejected`**. Sales orders gain
  `reject_reason` and `intake_case_id` (nullable). SO items gain `quote_sku`
  (nullable). Billing documents gain `source_quote_ref` (nullable, copied
  from the SO).
- Credit exposure now excludes `Rejected` orders. `Blocked (Credit)` orders
  still count.
- `GET /api/sales-orders/{so_number}/pdf` and
  `GET /api/purchase-orders/{po_number}/pdf`: optional `?download=1` →
  `Content-Disposition: attachment` (default stays `inline`).

### WeCPQ

- Quotes gain `currency` (`EUR` | `USD` | `GBP`), `valid_until` (ISO date)
  and `payment_terms`. These are always returned, and optional on create
  (defaults: EUR, created date + 30 days, Net 30) and on update (omitted =
  unchanged).
- Quote items gain the computed `sell_unit_price` and `sell_line_total`.
  `total_amount` = sum of `sell_line_total`; `subtotal` stays the cost
  subtotal.
- `GET /api/quotes/{ref}/pdf`: optional `?download=1` → attachment. The PDF
  shows the customer prices and only the Total, has currency / valid until /
  payment terms in the header, and paginates without truncation.

### Database / deployment

- WeCPQ `migrations/0001_add_quote_terms.sql`.
- WeSAP `migrations/0003_so_po_quote_unique.sql`,
  `0004_add_so_item_quote_sku.sql`, `0005_so_reject_case_billing_quote.sql`
  (rebuilds `sales_orders` for the new status CHECK).
- After migrating a live DB, run the data reset to load the new figures and
  quotes.
