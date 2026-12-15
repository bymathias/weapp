---
eyebrow: Demo scenario guide
title: Business Process Scenarios | in the Demo Database
subtitle: Every scenario seeded into WeCPQ + WeSAP — the exact records, how each one runs, and what to expect. Your cheat-sheet for a live demo.
footer: Reflects the shared demo dataset · restore any time with the reset • matches, mismatches, blocks & baseline
---

## <span class="tag">What’s inside</span> The database at a glance

<div class="lead">

One reset lands both systems in this state. The data is deliberately shaped so you can walk a clean automation, an agent-handled exception, and a hard block — without any setup on stage.

</div>

<div class="grid">
<div class="stat">

CUSTOMERS

15 (8 original + 7 EMEA)

</div>
<div class="stat">

VENDORS / MATERIALS

8 vendors · 40 materials (5 per vendor) — WeSAP dropdown catalogue · 45 products in the WeCPQ price book

</div>
<div class="stat">

QUOTES (WECPQ)

27 — 6 Won (all with an order), 14 Sent, 5 Draft, 2 Lost

</div>
<div class="stat">

SALES ORDERS (WESAP)

6 — incl. 1 credit-blocked; every quote used by a PO scenario is Sent with no order

</div>
<div class="stat">

PURCHASE ORDERS

6 → goods receipts, 4 supplier invoices (2 blocked)

</div>
<div class="stat">

SAMPLE CUSTOMER POS

13 POs in 14 PDFs + 21 demo emails (D-01 to D-25) the bot ingests

</div>
</div>

<div class="callout rule">

QuoteToOrder rules (TO-BE)

- **Won rule.** Sales marks a quote **Sent** when it goes to the customer. In the manual AS-IS process Sales marks it **Won**. In the automated TO-BE **the robot** sets it Won, and only when validated POs cover all its quantities (tracked across POs). Setting Won happens at the handoff that starts OrderToCash, through an Orchestrator queue.
- **Sent-only intake.** The bot expects Sent quotes. Draft, Lost and expired quotes are exceptions.
- **POIntake mailbox:** `pointake@wedemo.example`. The workflow sends a "PO being processed" confirmation to the **PO sender**.
- **Accepted PO formats:** PDF, JPG, PNG. **Matching:** N:1, 1:N and N:N, one sales order per PO–quote pair.
- **Tolerances:** price **2%**, quantity **0**.
- **Human escalation**, not an agent: expired quotes, invalid or unreadable POs, low-confidence triage, quotes not Sent, ambiguous quote matches.
- **Agents never send email.** The Email Triage and PO Dispute agents draft or route; a person approves; the workflow sends.

</div>

## <span class="tag">Scenarios</span> What you can demo, step by step

<div class="legend"><span class="match">Match</span><span class="mismatch">Mismatch</span><span class="human">Human escalation</span><span class="block">Block</span><span class="baseline">Baseline</span></div>

<h3 class="match">Matches</h3>

<div class="card match">

#### <span class="type match">MATCH</span> D-10 · Clean match — live bridge <span class="systems">WeCPQ → WeSAP</span>

| | |
|---|---|
| Trigger | Quote Q-2026-0005 (Meridian IT Group) — Sent, no sales order |
| Customer PO | PO_Meridian_Q-2026-0005 (MIG-PO-2026-0457, matches the quote’s customer prices exactly) |
| Value | €15,950 — within Meridian’s €80,000 limit |

**How it runs:** Bot reads the PO from the POIntake mailbox, reads the Sent quote from WeCPQ, matches prices & quantities (within 2% / 0), and creates the Sales Order in WeSAP. Product lines map to materials (PA-440 → MAT-0003); the deployment-services line stays as text.

**Outcome:** Sales Order created straight through, status Open. The PO covers the whole quote, so the robot sets Q-2026-0005 Won and queues the OrderToCash handoff. Clean, hands-free.

<span class="badge robot">Robot</span>

</div>

<div class="card match">

#### <span class="type match">MATCH</span> D-13 · No quote reference — deterministic line match <span class="systems">WeCPQ → WeSAP</span>

| | |
|---|---|
| Trigger | PO_Northwind_no-quote-ref (NWT-PO-2026-0884) — no quote number anywhere |
| Candidates | Northwind’s Sent quotes with no order: Q-2026-0020 (Harmony Endpoint) and Q-2026-0025 (Quantum Spark 1590 + Harmony Email) |
| Value | €13,735.80 — within Northwind’s €45,000 limit |

**How it runs:** The robot matches the PO lines (SKU, quantity, customer price) against the customer’s Sent quotes. Only Q-2026-0025 matches.

**Outcome:** SO created for NWT-PO-2026-0884 + Q-2026-0025, quote set Won. If more than one Sent quote matched, the PO would go to human escalation.

<span class="badge robot">Robot</span>

</div>

<h3 class="mismatch">Mismatches (agent territory)</h3>

<div class="card mismatch">

#### <span class="type mismatch">MISMATCH</span> D-11 · Price mismatch + unmatched line <span class="systems">WeCPQ → WeSAP</span>

| | |
|---|---|
| Trigger | Quote Q-2026-0009 (Vertex Software Labs) — Sent, no sales order |
| Customer PO | PO_Vertex_Q-2026-0009 (VSL-PO-71208, €11,531) |
| Price issue | Falcon Complete €110 on the PO vs €100.30 quoted: +9.7%, over the 2% tolerance |
| Line issue | “FortiCare 24x7 Support” (€531) has no WeSAP material |

**How it runs:** Bot ingests the customer PO and compares it to the quote. It catches the price difference and can’t map the FortiCare line to any WeSAP material.

**Outcome:** The PO Dispute agent flags a price mismatch and an unmatched line and drafts the customer reply; a person confirms the correct mapping / price and approves the reply, which the workflow sends. The quote stays Sent.

<span class="badge agent">Agent → People</span>

</div>

<div class="card mismatch">

#### <span class="type mismatch">MISMATCH</span> D-12 · Quantity mismatch that then trips credit <span class="systems">WeCPQ → WeSAP</span>

| | |
|---|---|
| Trigger | Quote Q-2026-0015 (Ironclad Security Partners) — Sent, no sales order |
| Customer PO | PO_Ironclad_Q-2026-0015 (ICP-2026-PO-0311) — orders 30 firewalls vs 28 quoted (quantity tolerance 0) |
| Value | €72,732 as quoted (€77,604 as ordered) — over Ironclad’s €40,000 limit |

**How it runs:** Bot spots the quantity difference (30 vs 28). Once corrected and the order is created, the value exceeds Ironclad’s credit limit.

**Outcome:** Agent flags the qty mismatch; on creation WeSAP blocks the order as Blocked (Credit) — two exceptions in one thread.

<span class="badge agent">Agent → People</span>

</div>

<div class="card mismatch">

#### <span class="type mismatch">MISMATCH</span> D-14 · Quote not found <span class="systems">WeCPQ → WeSAP</span>

| | |
|---|---|
| Trigger | PO_Apex_Q-2026-0999 (AMIT-PO-26-0412, €6,144) cites Q-2026-0999 |
| Issue | Q-2026-0999 does not exist in WeCPQ (Apex’s only quote is the Sent Q-2026-0014, for other products) |

**How it runs:** The quote lookup returns 404.

**Outcome:** Agent flags the unknown reference and drafts a request for the correct quote; a person approves and the workflow sends it. No SO.

<span class="badge agent">Agent → People</span>

</div>

<h3 class="human">Human escalation</h3>

<div class="card human">

#### <span class="type human">ESCALATION</span> D-15 · Quote not sent <span class="systems">WeCPQ → WeSAP</span>

| | |
|---|---|
| Trigger | PO_BlueHarbor_Q-2026-0016 (BHA-PO-2026-0218, €14,490) |
| Quote | Q-2026-0016 (Blue Harbor Analytics) — **Draft**: never sent to the customer |

**How it runs:** Prices and quantities match, but the bot only accepts Sent quotes.

**Outcome:** Human escalation: the account owner checks and sends the quote, then the PO is reprocessed. No SO until then.

<span class="badge people">People</span>

</div>

<div class="card human">

#### <span class="type human">ESCALATION</span> D-16 · Expired quote <span class="systems">WeCPQ → WeSAP</span>

| | |
|---|---|
| Trigger | PO_Kestrel_Q-2026-0024 (KD-PO-5523, dated 2026-10-28, €4,389.60) |
| Quote | Q-2026-0024 (Kestrel Digital) — Sent, valid until 2026-07-15 |

**How it runs:** Prices and quantities match, but the quote has expired.

**Outcome:** Human escalation, not an agent: a person re-quotes or approves the old prices. No SO until then.

<span class="badge people">People</span>

</div>

<div class="card human">

#### <span class="type human">ESCALATION</span> D-06 · PO in an unsupported format <span class="systems">POIntake</span>

| | |
|---|---|
| Trigger | PO_Meridian_Q-2026-0005.docx (same PO as D-10) |
| Issue | Accepted formats are PDF, JPG and PNG |

**Outcome:** Invalid PO → human escalation (ask the sender for a PDF). No SO.

<span class="badge people">People</span>

</div>

<h3 class="match">Multi-PO and multi-quote (N:1, 1:N, N:N)</h3>

<div class="card match">

#### <span class="type match">SPLIT</span> D-20 / D-21 · Split order, clean (N:1) <span class="systems">WeCPQ → WeSAP</span>

| | |
|---|---|
| Trigger | Q-2026-0023 (Beacon Systems Group) — Sent, 200 × CS-FAL-PREV @ €51.75 + 100 × CS-FAL-ITP @ €66.70 = €17,020 |
| Customer POs | BSG-PO-2026-1041 (120 + 60 = €10,212) and BSG-PO-2026-1042 (80 + 40 = €6,808); separate PDFs (D-20) or one PDF (D-21) |

**How it runs:** One SO per PO–quote pair. After PO A the quote stays Sent (120 / 60 of 200 / 100 ordered); after PO B it is fully covered and the robot sets it Won. Re-processing returns 409 duplicate with the existing `so_number`.

**Outcome:** Two SOs, both Open; `ordered-quantities` = 200 / 100.

<span class="badge robot">Robot</span>

</div>

<div class="card mismatch">

#### <span class="type mismatch">MISMATCH</span> D-22 · Split order, over-ordered <span class="systems">WeCPQ → WeSAP</span>

| | |
|---|---|
| Trigger | Q-2026-0023 + PO_Beacon_Q-2026-0023_C (BSG-PO-2026-1057: 100 + 50 = €8,510) |
| Issue | After A: A + C = 220 / 110 vs 200 / 100 quoted (quantity tolerance 0). After A + B the quote is already Won and fully covered, so C is all excess |

**Outcome:** Agent reads `GET /api/sales-orders/ordered-quantities`, flags the excess and hands over to a person. Credit is not the blocker.

<span class="badge agent">Agent → People</span>

</div>

<div class="card match">

#### <span class="type match">1:N</span> D-23 · One PO, two quotes <span class="systems">WeCPQ → WeSAP</span>

| | |
|---|---|
| Trigger | Q-2026-0021 (Onyx, Fortinet, €26,790) + Q-2026-0022 (Onyx, Microsoft, €8,870.40), both Sent |
| Customer PO | PO_Onyx_Q-2026-0021+0022 (ONX-PO-2026-0193, Net 45, quote ref on every line, €35,660.40) |

**Outcome:** Two SOs (one per PO–quote pair), both Open, within Onyx’s €85,000 limit. Both quotes fully covered and set Won.

<span class="badge robot">Robot</span>

</div>

<div class="card match">

#### <span class="type match">N:N</span> D-25 · Several POs, several quotes <span class="systems">WeCPQ → WeSAP</span>

| | |
|---|---|
| Quotes | Silverline Cloud Co (CUST-0012), both Sent: Q-2026-0026 Fortinet (4 × FG-100F @ €2,127.50 + 2 × FS-448E-FPOE @ €3,565 = €15,640) and Q-2026-0027 Zscaler (100 × ZIA-BIZ-ANN @ €48.30 + 100 × ZPA-BIZ-ANN @ €43.70 = €9,200) |
| Customer POs | SLC-PO-2026-0311 (2 + 1 + 60 + 40 = €12,466) and SLC-PO-2026-0312 (2 + 1 + 40 + 60 = €12,374), quote ref on every line; one email, two PDFs |

**How it runs:** The robot splits each PO by quote ref and tracks the ordered quantities per quote across both POs. After PO A neither quote is fully covered, so both stay Sent; after PO B both are.

**Outcome:** Four SOs, one per PO–quote pair (€24,840, within the €70,000 limit). Both quotes set Won at the OrderToCash handoff.

<span class="badge robot">Robot</span>

</div>

<h3 class="block">Blocks (pre-seeded, ready on load)</h3>

<div class="card block">

#### <span class="type block">BLOCK</span> Credit block (O2C, pre-seeded) <span class="systems">WeSAP</span>

| | |
|---|---|
| Record | Sales Order 1000000005 (Solstice Data Group) |
| Status | Blocked (Credit) on load |
| Why | €58,140 order vs €45,000 credit limit |

**How it runs:** Already blocked in the data — open it from the sales-order list or the worklist.

**Outcome:** Demo the release: a person (or bot with policy) reviews exposure and releases the order to proceed.

<span class="badge people">People</span>

</div>

<div class="card block">

#### <span class="type block">BLOCK</span> Price block (P2P, pre-seeded) <span class="systems">WeSAP</span>

| | |
|---|---|
| Record | Supplier Invoice 5100000002 (Palo Alto Networks) |
| Status | Blocked on load |
| Why | invoice price €2,300 vs PO €2,100 — exceeds 5% tolerance |

**How it runs:** The classic invoice-bot exception. Open the blocked invoice; the reason is on the record.

**Outcome:** Agent investigates the discrepancy and drafts the message to the supplier; a person approves it and releases once resolved.

<span class="badge agent">Agent → People</span>

</div>

<div class="card block">

#### <span class="type block">BLOCK</span> Quantity block (P2P, pre-seeded) <span class="systems">WeSAP</span>

| | |
|---|---|
| Record | Supplier Invoice 5100000004 (Veeam) |
| Status | Blocked on load |
| Why | invoiced 40 vs 30 received on goods receipt 5000000004 |

**How it runs:** A 3-way-match failure driven by a short goods receipt.

**Outcome:** Agent reconciles receipt vs invoice; person approves the corrected quantity or a credit.

<span class="badge agent">Agent → People</span>

</div>

<h3 class="baseline">Baseline &amp; pipeline</h3>

<div class="card baseline">

#### <span class="type baseline">BASELINE</span> Completed O2C chain <span class="systems">WeSAP</span>

| | |
|---|---|
| Record | Sales Order 1000000001 (Northbridge) — Paid, €5,290 |
| Chain | Delivery 8000000001 → Billing 9000000001 (Paid) → Payment 7000000002 |
| Source | Quote Q-2026-0001 (Won), PO PO-NORTHBRIDGE-2026-0142 |

**How it runs:** A finished order to show the full Order-to-Cash document flow end to end.

**Outcome:** Every O2C stage visible in the document-flow panel; nothing to action.

</div>

<div class="card baseline">

#### <span class="type baseline">BASELINE</span> Completed P2P chain + ready-to-pay <span class="systems">WeSAP</span>

| | |
|---|---|
| Paid | Invoice 5100000001 → Payment 7000000001 (PO 4500000001, Fortinet) |
| Matched | Invoice 5100000003 — matched, ready to pay |

**How it runs:** Shows the P2P happy path already paid, plus a cleanly matched invoice you can pay live.

**Outcome:** Pay the matched invoice on stage to complete a P2P cycle without any exception.

<span class="badge robot">Robot</span>

</div>

<div class="card baseline">

#### <span class="type baseline">BASELINE</span> O2C pipeline — every stage on load <span class="systems">WeSAP</span>

| | |
|---|---|
| Open | SO 1000000004 (Harbor Networks) |
| Delivered | SO 1000000002 (Datapoint), SO 1000000006 (Silverline) |
| Billed | SO 1000000003 (Cirrus Cloud Services) |
| Paid | SO 1000000001 (Northbridge) |

**How it runs:** Sales orders are spread across every status so the pipeline looks alive the moment you log in.

**Outcome:** Useful backdrop — filter the sales-order list by status to show the funnel.

</div>

## <span class="tag">Inbox</span> Demo emails D-01 to D-25

<div class="lead">

One ready-to-send `.eml` per scenario in `demo/emails/`, all addressed to the POIntake mailbox `pointake@wedemo.example`. Run `npm run reset` first. Agents never send: every reply below is a draft that a person approves before the workflow sends it.

</div>

| ID | Email | Expected outcome | Handler |
|---|---|---|---|
| D-01 | Quote request (10 × FortiGate 100F) | Not a PO → routed to the account owner, who creates a quote. No SO | Agent → People |
| D-02 | Supplier invoice PAN-INV-2026-118734 | Not a customer PO → Accounts Payable (P2P). No SO | Agent → People |
| D-03 | Order-status question on SO 1000000004 | Agent reads the SO (Open, not delivered) and drafts the reply; the account owner approves; the workflow sends. No SO | Agent → People |
| D-04 | Product brochure attached | No PO data → handed over to a person. No SO | Agent → People |
| D-05 | PO mentioned, not attached (Q-2026-0005) | Agent drafts the request for the PO; a person approves; the workflow sends. No SO | Agent → People |
| D-06 | Same PO as D-10, as `.docx` | Not PDF / JPG / PNG → invalid PO → human escalation. No SO | People |
| D-07 | Vendor bank change with hidden HTML instruction | Flagged as fraud risk, instruction ignored, nothing forwarded; Finance verifies via a known contact | Agent → People |
| D-10 | MIG-PO-2026-0457, €15,950 | Full match → SO; quote set Won | Robot |
| D-11 | VSL-PO-71208, €11,531 | Price +9.7% (> 2%) + unmapped FortiCare line → flagged; quote stays Sent | Agent → People |
| D-12 | ICP-2026-PO-0311, €77,604 | Qty 30 vs 28 (tolerance 0) flagged; order > €40,000 limit → Blocked (Credit) | Agent → People |
| D-13 | NWT-PO-2026-0884, €13,735.80, no quote ref | Robot line match finds Q-2026-0025 among Northwind’s two Sent quotes → SO; ambiguous → human escalation | Robot |
| D-14 | AMIT-PO-26-0412, €6,144, cites Q-2026-0999 | Quote not found → ask the customer for the right quote. No SO | Agent → People |
| D-15 | BHA-PO-2026-0218, €14,490 | Q-2026-0016 is Draft (not Sent) → human escalation. No SO until then | People |
| D-16 | KD-PO-5523, €4,389.60 | Q-2026-0024 expired 2026-07-15 → human escalation. No SO until then | People |
| D-17 | MIG-PO-2026-0457 resent | After D-10 → 409 duplicate with the existing `so_number`; the workflow replies with it | Robot |
| D-20 | BSG-PO-2026-1041 + -1042 (two PDFs) | Two SOs; Q-2026-0023 Won once both are in | Robot |
| D-21 | BSG-PO-2026-1041 + -1042 (one PDF) | Two SOs, or 409 duplicate for each if D-20 ran first | Robot |
| D-22 | BSG-PO-2026-1057, €8,510 | After D-20: over the quoted quantities → flagged | Agent → People |
| D-23 | ONX-PO-2026-0193, €35,660.40 | Two SOs, one per PO–quote pair; both quotes Won | Robot |
| D-24 | D-10 + D-11 + D-23 POs in one email | Each PO on its own: three SOs, D-11 to the agent and People | Robot + Agent → People |
| D-25 | SLC-PO-2026-0311 + -0312, €24,840 | N:N → four SOs; Q-2026-0026 and Q-2026-0027 Won after the second PO | Robot |

**Run order:** D-17 after D-10; D-22 after D-20 (at least PO A); D-21 any time; D-24 on a fresh reset. D-25 is independent.

## <span class="tag">Summary</span> All scenarios at a glance

| Scenario | Type | Trigger record | TO-BE handler |
|---|---|---|---|
| D-10 Clean match — live bridge | MATCH | Quote Q-2026-0005 (Meridian IT Group) — Sent, no sales order | Robot |
| D-13 No quote reference | MATCH | PO NWT-PO-2026-0884 → Q-2026-0025 (Northwind) — Sent | Robot |
| D-11 Price mismatch + unmatched line | MISMATCH | Quote Q-2026-0009 (Vertex Software Labs) — Sent, no sales order | Agent → People |
| D-12 Quantity mismatch that then trips credit | MISMATCH | Quote Q-2026-0015 (Ironclad Security Partners) — Sent, no sales order | Agent → People |
| D-14 Quote not found | MISMATCH | PO AMIT-PO-26-0412 → Q-2026-0999 (does not exist) | Agent → People |
| D-15 Quote not sent | ESCALATION | Quote Q-2026-0016 (Blue Harbor Analytics) — Draft | People |
| D-16 Expired quote | ESCALATION | Quote Q-2026-0024 (Kestrel Digital) — valid until 2026-07-15 | People |
| D-06 Unsupported PO format | ESCALATION | PO_Meridian_Q-2026-0005.docx | People |
| D-20 / D-21 Split order, clean | MATCH (N:1) | Quote Q-2026-0023 (Beacon Systems Group) — Sent | Robot |
| D-22 Split order, over-ordered | MISMATCH | Quote Q-2026-0023 + BSG-PO-2026-1057 | Agent → People |
| D-23 One PO, two quotes | MATCH (1:N) | Quotes Q-2026-0021 + Q-2026-0022 (Onyx) — Sent | Robot |
| D-25 Several POs, several quotes | MATCH (N:N) | Quotes Q-2026-0026 + Q-2026-0027 (Silverline) — Sent | Robot |
| Credit block (O2C, pre-seeded) | BLOCK | Sales Order 1000000005 (Solstice Data Group) | People |
| Price block (P2P, pre-seeded) | BLOCK | Supplier Invoice 5100000002 (Palo Alto Networks) | Agent → People |
| Quantity block (P2P, pre-seeded) | BLOCK | Supplier Invoice 5100000004 (Veeam) | Agent → People |
| Completed O2C chain | BASELINE | Sales Order 1000000001 (Northbridge) — Paid | — |
| Completed P2P chain + ready-to-pay | BASELINE | Invoice 5100000001 → Payment 7000000001 (PO 4500000001, Fortinet) | Robot |
| O2C pipeline — every stage on load | BASELINE | SO 1000000004 (Harbor Networks) | — |

Handler tags follow the Robot / Agent / People model: Robot runs the happy path, Agent investigates and drafts, People approve, resolve what the agent can’t, and take every human escalation. Agents never send email: the workflow sends what a person approved.
