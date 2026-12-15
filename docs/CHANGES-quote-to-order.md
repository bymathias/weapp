# QuoteToOrder → OrderToCash: design and changes

How the TO-BE QuoteToOrder automation works, and what changed in the demo
data, emails and guides to match it. All figures come from
`demo/demo-seed-data.json`. The three `docs/*.pdf` guides are generated from
`docs/src/*.md` with `npm run docs:pdf`.

## 1. Design

### Quote status and the Won rule

| Step | AS-IS (manual) | TO-BE (automated) |
|---|---|---|
| Quote sent to the customer | Sales marks the quote **Sent** | Sales marks the quote **Sent** (unchanged) |
| Customer PO arrives | Order Administrator matches it by hand | The robot reads it from the POIntake mailbox and matches it |
| Quote becomes **Won** | Sales marks it Won when the customer accepts | **The robot** sets it Won, and only when validated POs cover all the quote's quantities. Coverage is tracked across POs (`GET /api/sales-orders/ordered-quantities`) |
| Handoff to OrderToCash | Someone re-keys the quote into WeSAP | Setting Won happens at the handoff that starts OrderToCash, through an Orchestrator queue item |

- The robot expects **Sent** quotes. **Draft**, **Lost** and **expired**
  quotes are exceptions.
- A quote that a PO only partly covers stays **Sent** and accepts further
  POs. Once the POs cover all its quantities, the robot sets it **Won** with
  the existing `PUT /api/quotes/{ref}` (status `Won`). The quote is then
  locked.
- A PO against a quote that is already Won and fully covered is an over-order
  (D-22).

### POIntake mailbox

Customer POs are sent to **`pointake@wedemo.example`** (display name "WeDemo
POIntake"). It replaces `orders@wedemo.example`.

### Accepted PO formats

**PDF, JPG and PNG.** Any other format (e.g. `.docx`, D-06) is an invalid PO
and goes to human escalation, with a request to the sender for a PDF.

### PO-to-quote matching

- **N:1**: several POs against one quote (D-20, D-21, D-22).
- **1:N**: one PO covering several quotes, with a quote ref per line (D-23).
- **N:N**: several POs, each covering part of several quotes (D-25).
- One WeSAP sales order is created per **PO–quote pair**
  (`customer_po_number` + `source_quote_ref`).
- **No quote ref on the PO (D-13):** the robot matches the PO lines (SKU,
  quantity, customer price, within the tolerances below) against the
  customer's Sent quotes with no sales order. The match is deterministic and
  done by the robot, not by an agent. Exactly one match: the order goes
  ahead. More than one match, or none: human escalation.

### Tolerances

| Check | Tolerance | Example |
|---|---|---|
| Unit price, PO vs quote customer price | **2%** | D-11: Falcon Complete 110 vs 100.30 = **+9.7%** → fails |
| Quantity, PO (plus quantities already ordered) vs quote | **0** | D-12: 30 vs 28 → fails; D-22: 220 / 110 vs 200 / 100 → fails |

### Exceptions and handlers

| Exception | Handler |
|---|---|
| Expired quote (D-16) | **Human escalation** (not an agent) |
| Invalid or unreadable PO (wrong format, unreadable scan, no PO data) (D-06) | **Human escalation** |
| Low-confidence email triage | **Human escalation** |
| More than one Sent quote matches a PO with no quote ref | **Human escalation** |
| Quote not Sent: Draft (D-15) or Lost | **Human escalation** |
| Price or quantity outside tolerance, unmatched line (D-11, D-12, D-22) | PO Dispute agent → People |
| Non-PO email (D-01..D-05, D-07) | Email Triage agent → People |

### Agents never send email

The **Email Triage** and **PO Dispute** agents never send email. They draft
a reply or route the case. A person approves (or edits) the draft, and the
workflow sends it. This applies to D-03 (order-status reply) and D-05
(request for the missing PO).

### "PO being processed" acknowledgement

When a PO is accepted for processing, the workflow sends a "PO being
processed" confirmation to the **PO sender** (the `From` address of the
email that carried the PO). The confirmation goes to that person, not to
the customer's account owner.

## 2. Data changes (`npm run reset` loads them)

| Quote | Before | After | Scenario |
|---|---|---|---|
| Q-2026-0005 Meridian | Won | **Sent** | D-10, D-17, D-24 |
| Q-2026-0009 Vertex | Won | **Sent** | D-11, D-24 |
| Q-2026-0015 Ironclad | Won | **Sent** | D-12 |
| Q-2026-0016 Blue Harbor | Sent | **Draft** | D-15 (now QUOTE NOT SENT) |
| Q-2026-0021 / 0022 Onyx | Won | **Sent** | D-23, D-24 |
| Q-2026-0023 Beacon | Won | **Sent** | D-20, D-21, D-22 |
| Q-2026-0024 Kestrel | Won (expired) | **Sent** (expired) | D-16 |
| Q-2026-0025 Northwind | Won | **Sent** | D-13 |
| Q-2026-0026 Silverline | — | **new, Sent** | D-25 |
| Q-2026-0027 Silverline | — | **new, Sent** | D-25 |

Quotes with a pre-seeded sales order (Q-2026-0001, 0003, 0007, 0011, 0013,
0017) stay Won. Northwind's Q-2026-0020 stays Sent: it is the second Sent
quote that the D-13 line matching has to rule out. WeCPQ now has 27 quotes:
6 Won, 14 Sent, 5 Draft, 2 Lost. No WeSAP data changed.

### New scenario D-25: N POs, N quotes (Robot)

- **Quotes** (Silverline Cloud Co, CUST-0012, credit limit €70,000, Net 30,
  valid until 2027-06-30, margin 15%):
  - Q-2026-0026 Fortinet: 4 × FG-100F @ €2,127.50 + 2 × FS-448E-FPOE @
    €3,565.00 = **€15,640**
  - Q-2026-0027 Zscaler: 100 × ZIA-BIZ-ANN @ €48.30 + 100 × ZPA-BIZ-ANN @
    €43.70 = **€9,200**
- **POs** (quote ref on every line), both in `D-25_n-pos-n-quotes.eml`:
  - `PO_Silverline_Q-2026-0026+0027_A.pdf`, SLC-PO-2026-0311: 2 FG-100F, 1
    FS-448E-FPOE, 60 ZIA, 40 ZPA = **€12,466**
  - `PO_Silverline_Q-2026-0026+0027_B.pdf`, SLC-PO-2026-0312: 2 FG-100F, 1
    FS-448E-FPOE, 40 ZIA, 60 ZPA = **€12,374**
- **Outcome:** four SOs, one per PO–quote pair (€24,840 in total; with SO
  1000000006 still unpaid, Silverline's exposure stays within the €70,000
  limit). After PO A both quotes stay Sent. After PO B both are fully covered
  and the robot sets them Won.

## 3. Demo catalogue changes

| ID | Change |
|---|---|
| D-02 | Text: "orders mailbox" → "POIntake mailbox" |
| D-03 | The agent drafts the reply; the account owner approves; the workflow sends |
| D-05 | The agent drafts the request for the PO; a person approves; the workflow sends. Handler Agent → **Agent → People** |
| D-06 | `.docx` is not an accepted format → human escalation, no SO. Handler **People** |
| D-10, D-11, D-12, D-20, D-23 | Quote is **Sent**; the robot sets it Won when POs cover it |
| D-11 | Fails the 2% price tolerance (+9.7%); quote stays Sent |
| D-12 | Fails the quantity tolerance of 0 (30 vs 28); quote stays Sent |
| D-13 | The robot matches lines, not the agent; ambiguous → human escalation. Handler Agent → **Robot** |
| D-15 | Renamed **QUOTE NOT SENT**: Q-2026-0016 is Draft → human escalation. Email file `D-15_quote-not-sent.eml`. Handler **People** |
| D-16 | Expired → **human escalation**, not an agent. Handler **People** |
| D-22 | After A + B the quote is Won and fully covered, so C is all excess |
| D-25 | **New**: N:N, see above |
| All emails | To `WeDemo POIntake <pointake@wedemo.example>` |

## 4. API, selectors, schema

- **No REST API change** and **no selector change**. Setting Won uses the
  existing `PUT /api/quotes/{ref}`, which still returns `409` once a quote
  is Won.
- **No D1 schema migration, no KV.** This is a data-only change: deploy, then
  `npm run reset` (both remote databases).
