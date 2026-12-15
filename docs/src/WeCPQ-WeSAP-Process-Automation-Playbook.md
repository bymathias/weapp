---
eyebrow: UiPath automation playbook
title: Automating Business Processes | with WeCPQ & WeSAP
subtitle: Purchase-to-Pay and Order-to-Cash — from as-is manual process to a to-be automated one.
chips: WeCPQ · CPQ / quoting | WeSAP · SAP-style ERP | UiPath · automation layer
footer: Demo enablement document • process flows, as-is vs to-be, and reusable demo scenarios | Prepared for solution-architect demos · agentic AI & RPA
---

## <span class="tag">Process 1</span> Purchase-to-Pay (P2P)

<div class="lead">

Purchase-to-Pay is the procurement cycle: identify a need, order from a vendor, receive the goods, process the vendor’s invoice and pay. In WeSAP it runs Purchase Order → Goods Receipt → Supplier Invoice → 3-way match → Payment.

</div>

<div class="legend"><span class="baseline">WeCPQ (quote)</span><span class="baseline">WeSAP (ERP)</span><span class="mismatch">UiPath robot</span><span class="human">Business user</span><span class="block">Exception path</span></div>

### As-is — today, without automation

<div class="step user">

#### <span class="num">1</span> <span class="role">Business user</span>

Buyer raises a Purchase Order in WeSAP for the goods or services needed.

</div>

<div class="step user">

#### <span class="num">2</span> <span class="role">Business user</span>

Goods arrive; warehouse manually posts a Goods Receipt in WeSAP.

</div>

<div class="step user">

#### <span class="num">3</span> <span class="role">Business user</span>

Vendor emails a PDF invoice to the shared accounts-payable mailbox.

</div>

<div class="step user">

#### <span class="num">4</span> <span class="role">Business user</span>

AP clerk opens the PDF and manually keys the invoice into WeSAP.

</div>

<div class="step user">

#### <span class="num">5</span> <span class="role">Business user</span>

AP clerk manually compares PO, Goods Receipt and Invoice (3-way match).

<div class="exception-note"><b>Exception:</b> price or quantity mismatch: invoice blocked. Clerk emails buyer and vendor to resolve, then waits.</div>

</div>

<div class="step user">

#### <span class="num">6</span> <span class="role">Business user</span>

Manager reviews and approves the invoice for payment.

</div>

<div class="step user">

#### <span class="num">7</span> <span class="role">Business user</span>

AP schedules and posts the outgoing payment in WeSAP.

</div>

<div class="callout pain">

⚠ Why it hurts

- Manual keying of every invoice — slow and error-prone.
- 3-way matching done by eye; discrepancies chased over email.
- Blocked invoices stall with no clear owner or audit trail.
- Volume spikes at month-end create a payments backlog.

</div>

### To-be — with UiPath automation

<div class="step robot">

#### <span class="num">1</span> <span class="role">UiPath robot</span>

Robot monitors the AP mailbox and detects each new invoice as it arrives.

</div>

<div class="step robot">

#### <span class="num">2</span> <span class="role">UiPath robot</span>

Document Understanding extracts vendor, PO number, amounts and line items.

</div>

<div class="step robot">

#### <span class="num">3</span> <span class="role">UiPath robot</span>

Robot posts the invoice into WeSAP through the API, no manual keying.

</div>

<div class="step robot">

#### <span class="num">4</span> <span class="role">UiPath robot</span>

Robot runs the 3-way match against PO and Goods Receipt automatically.

<div class="exception-note"><b>Exception:</b> outside tolerance: robot routes the blocked invoice to the AP worklist with full context for one clerk to decide.</div>

</div>

<div class="step robot">

#### <span class="num">5</span> <span class="role">UiPath robot</span>

Within tolerance the robot auto-releases and triggers payment in WeSAP.

</div>

<div class="step user">

#### <span class="num">6</span> <span class="role">Business user</span>

Staff handle only the genuine exceptions surfaced in the worklist.

</div>

<div class="callout gain">

✓ What improves

- Clean invoices flow straight through — no human touch.
- Automated 3-way match with a defined tolerance band.
- Only true exceptions reach staff, with full context attached.
- Faster cycle time, fewer errors, complete audit log.

</div>

## <span class="tag">Process 2</span> Order-to-Cash (O2C)

<div class="lead">

Order-to-Cash is the revenue cycle from customer order to collected cash. Here it spans two systems: the customer’s PO against a quote in WeCPQ becomes a Sales Order in WeSAP, then Delivery → Billing → Payment. The front part, from customer PO to Won quote, is **QuoteToOrder**; it hands over to **OrderToCash**.

</div>

<div class="legend"><span class="baseline">WeCPQ (quote)</span><span class="baseline">WeSAP (ERP)</span><span class="mismatch">UiPath robot</span><span class="human">Business user</span><span class="block">Exception path</span></div>

### As-is — today, without automation

<div class="step system">

#### <span class="num">1</span> <span class="role">WeCPQ</span>

Sales rep builds a quote for the customer in WeCPQ, sends it and marks it Sent.

</div>

<div class="step user">

#### <span class="num">2</span> <span class="role">Business user</span>

Customer accepts and sends a PO; the rep marks the quote as Won in WeCPQ.

</div>

<div class="step user">

#### <span class="num">3</span> <span class="role">Business user</span>

Someone re-keys the quote into WeSAP as a Sales Order (swivel-chair).

</div>

<div class="step user">

#### <span class="num">4</span> <span class="role">Business user</span>

Finance manually checks the customer's credit limit and exposure.

<div class="exception-note"><b>Exception:</b> over the credit limit: order put on hold; emails back and forth with finance for approval.</div>

</div>

<div class="step user">

#### <span class="num">5</span> <span class="role">Business user</span>

Warehouse creates the delivery and deducts stock in WeSAP.

</div>

<div class="step user">

#### <span class="num">6</span> <span class="role">Business user</span>

Finance generates the billing document / customer invoice.

</div>

<div class="step user">

#### <span class="num">7</span> <span class="role">Business user</span>

AR monitors the account and clears the incoming payment.

</div>

<div class="callout pain">

⚠ Why it hurts

- The Won quote is re-keyed into WeSAP by hand (swivel-chair).
- Re-keying introduces errors and delays order confirmation.
- Credit checks are manual and inconsistent.
- The two systems are disconnected; status is opaque to sales.

</div>

### To-be — with UiPath automation

<div class="callout rule">

QuoteToOrder rules

- The robot expects **Sent** quotes. Draft, Lost and expired quotes are exceptions.
- The robot sets a quote **Won** only when validated POs cover all its quantities, tracked across POs. Setting Won happens at the handoff that starts OrderToCash, through an Orchestrator queue.
- POIntake mailbox `pointake@wedemo.example`. Accepted PO formats: **PDF, JPG, PNG**. Matching: **N:1, 1:N, N:N**.
- Tolerances: **price 2%**, **quantity 0**.
- **Human escalation** (no agent): expired quotes, invalid or unreadable POs, low-confidence triage, quotes not Sent, ambiguous quote matches.
- The **Email Triage** and **PO Dispute** agents never send email: they draft or route, a person approves, the workflow sends.

</div>

<div class="step robot">

#### <span class="num">1</span> <span class="role">UiPath robot</span>

A customer email arrives in the POIntake mailbox. The Email Triage agent classifies it; non-PO mail is routed, with a draft reply where one is needed.

<div class="exception-note"><b>Exception:</b> low-confidence triage → human escalation.</div>

</div>

<div class="step robot">

#### <span class="num">2</span> <span class="role">UiPath robot</span>

Robot extracts each PO from the attachments (PDF, JPG or PNG; several POs per file allowed) and the workflow sends a "PO being processed" confirmation to the PO sender.

<div class="exception-note"><b>Exception:</b> invalid format or unreadable PO → human escalation.</div>

</div>

<div class="step robot">

#### <span class="num">3</span> <span class="role">UiPath robot</span>

Robot reads the quote(s) from the WeCPQ API — by the quote ref on the PO or its lines, or by deterministic line matching against the customer’s Sent quotes — and matches prices (2%) and quantities (0), including quantities already ordered on earlier POs.

<div class="exception-note"><b>Exception:</b> expired quote, quote not Sent, or more than one matching quote → human escalation. Out of tolerance or unmatched line → the PO Dispute agent drafts, a person decides and approves, the workflow sends.</div>

</div>

<div class="step robot">

#### <span class="num">4</span> <span class="role">UiPath robot</span>

Robot creates one Sales Order in WeSAP per PO–quote pair via API, carrying customer, lines, customer PO number and quote ref. A resent PO returns 409 duplicate and nothing is created twice.

</div>

<div class="step robot">

#### <span class="num">5</span> <span class="role">UiPath robot</span>

When validated POs cover all of a quote’s quantities, the robot sets the quote Won in WeCPQ and adds an Orchestrator queue item that starts OrderToCash.

</div>

<div class="step system">

#### <span class="num">6</span> <span class="role">WeSAP</span>

WeSAP runs the credit check automatically on order creation.

<div class="exception-note"><b>Exception:</b> over limit: order is blocked for credit; robot routes it to the finance worklist for release.</div>

</div>

<div class="step robot">

#### <span class="num">7</span> <span class="role">UiPath robot</span>

On the happy path the robot creates the delivery and billing document.

</div>

<div class="step robot">

#### <span class="num">8</span> <span class="role">UiPath robot</span>

Robot monitors payment and updates the order status to cleared.

</div>

<div class="callout gain">

✓ What improves

- Quote-to-order is straight-through — zero re-keying.
- Orders are created in seconds, the moment a PO is validated; the quote is Won only when it is fully ordered.
- Credit exceptions are surfaced automatically to finance.
- WeCPQ and WeSAP stay consistent end-to-end.
- People see only real exceptions, and approve every message before it is sent.

</div>

## <span class="tag">Process 3</span> Quote-to-Order Bridge — the flagship joint demo

<div class="lead">

A three-minute spotlight carved out of Order-to-Cash: it shows WeCPQ, WeSAP and UiPath working as one. Nothing communicates “automation across systems” faster.

</div>

<div class="flow">
<div><b>POINTAKE</b>Customer PO arrives against a Sent quote</div>
<div><b>UIPATH ROBOT</b>Robot reads and matches the quote via WeCPQ API</div>
<div><b>UIPATH ROBOT</b>Robot posts Sales Order(s) to WeSAP API</div>
<div><b>WECPQ</b>Quote fully covered → robot sets it Won</div>
<div><b>WESAP</b>Sales Order live; OrderToCash queued</div>
</div>

The robot is the only thing that touches both systems — neither app knows the other exists. That is the honest RPA story.

<div class="callout gain">

✓ Why it lands in a demo

- Two recognisable systems on screen (a CPQ and a SAP-style ERP).
- A visible before/after: manual re-keying vs an instant, hands-free order.
- Natural springboard into the credit-limit exception for the “agentic” act.
- Multi-PO cases (split orders, one PO for two quotes, N:N in D-25) show the Won rule tracking quantities across POs.

</div>

## <span class="tag">More demos</span> Additional scenarios with WeCPQ & WeSAP

<div class="lead">

Beyond the two core processes, the same two apps support a family of demos — from simple straight-through automation to agentic, human-in-the-loop decisioning.

</div>

| Scenario | Systems | Showcases | Impact |
|---|---|---|---|
| Quote-to-Order bridge | WeCPQ → WeSAP | API-to-API integration across two systems | ★★★★★ |
| Blocked-invoice handling | WeSAP | Agentic decisioning on exceptions | ★★★★ |
| Credit-limit review & release | WeCPQ + WeSAP | Human-in-the-loop judgement | ★★★★ |
| Customer master-data sync | WeCPQ + WeSAP | Data integrity / integration | ★★★ |
| AR/AP aging & cash report | WeCPQ + WeSAP | Multi-system reporting | ★★★ |

#### 1. Quote-to-Order bridge

Systems: WeCPQ → WeSAP • Showcases: API-to-API integration across two systems

The single highest-impact demo: a customer PO against a Sent quote in WeCPQ is turned into a WeSAP Sales Order by the robot in seconds, and the quote is set Won once fully ordered. Isolates the cross-system “swivel-chair” that RPA removes.

#### 2. Blocked-invoice handling

Systems: WeSAP • Showcases: Agentic decisioning on exceptions

Robot works the WeSAP worklist of blocked invoices, gathers PO and Goods-Receipt context, auto-releases those within policy and escalates the rest with a summary.

#### 3. Credit-limit review & release

Systems: WeCPQ + WeSAP • Showcases: Human-in-the-loop judgement

Robot detects credit-blocked orders, compiles customer exposure (open orders, overdue invoices), recommends approve/reject and releases on human approval.

#### 4. Customer master-data sync

Systems: WeCPQ + WeSAP • Showcases: Data integrity / integration

A new or updated customer in one system is propagated to the other, keeping master data aligned. Quiet but essential — it underpins every cross-system demo.

#### 5. AR/AP aging & cash report

Systems: WeCPQ + WeSAP • Showcases: Multi-system reporting

Robot pulls open payables from WeSAP, open receivables/billing and the WeCPQ pipeline into one consolidated report or email for finance.
