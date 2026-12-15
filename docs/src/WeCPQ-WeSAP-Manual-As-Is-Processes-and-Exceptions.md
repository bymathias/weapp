---
eyebrow: Manual as-is processes · deep reference
title: Purchase-to-Pay, Order-to-Cash & | Quotation
subtitle: The full manual process — who does what at each step, what it produces, and every exception that can occur — with a suggested Robot / Agent / People handler for the UiPath to-be design. Order-to-Cash follows the PO-driven model (customer returns a Purchase Order against the Sent quote).
chips: WeCPQ · quoting | WeSAP · ERP
footer: Combined manual walkthrough + exceptions catalogue • the complete as-is picture that drives the to-be automation
---

## <span class="tag">The cast</span> Who does what — roles & the to-be legend

<div class="lead">

Every step is owned by a specific role; the colours below carry through to the steps. Each step also lists the exceptions that can occur there, tagged with a suggested to-be handler once UiPath automation is in place.

</div>

<div class="roles">
<div class="role-card">

**SR · Sales Representative**

Sales

Builds and sends customer quotes and marks them Sent; in the as-is process also wins or loses the deal.

</div>
<div class="role-card">

**SM · Sales Manager**

Sales

Reviews and approves pricing when margin or discount is outside policy.

</div>
<div class="role-card">

**OA · Order Administrator**

Procurement

Turns a customer PO against a quote into a sales order in the ERP.

</div>
<div class="role-card">

**BP · Buyer / Purchaser**

Procurement

Raises purchase orders to vendors for goods and services.

</div>
<div class="role-card">

**WC · Warehouse Clerk**

Warehouse

Receives incoming goods and ships outbound deliveries.

</div>
<div class="role-card">

**AP · Accounts Payable Clerk**

Finance – AP

Registers vendor invoices and performs the 3-way match.

</div>
<div class="role-card">

**CC · Credit Controller**

Finance – Credit

Checks a customer's credit limit and exposure before fulfilment.

</div>
<div class="role-card">

**FA · Finance / AP Manager**

Finance – Credit

Approves releases — blocked invoices and credit holds.

</div>
<div class="role-card">

**BC · Billing Clerk**

Finance – AR

Issues the customer invoice once goods are delivered.

</div>
<div class="role-card">

**AR · Accounts Receivable Clerk**

Finance – AR

Collects the incoming payment and clears the account.

</div>
<div class="role-card">

**TC · Treasury Clerk**

Treasury

Executes the outgoing payment to the vendor.

</div>
</div>

#### To-be handler legend

| Handler | Meaning |
|---|---|
| <span class="badge robot">Robot</span> | Rules-based |
| <span class="badge agent">Agent</span> | Judgement / comms: investigates, **drafts** replies or routes. Agents never send email |
| <span class="badge people">People</span> | Approval / escalation. **Human escalation** goes straight to a person, with no agent in between |
| <span class="badge agent">Agent → People</span> | Agent works it, human signs off (and approves any draft before the workflow sends it) |

## <span class="tag">Process 1</span> Purchase-to-Pay (P2P) <span class="systems">WeSAP</span>

<div class="lead">

Purchase-to-Pay is how the company buys from vendors and pays them: raise an order, receive the goods, register and match the vendor's invoice, then pay. It runs end-to-end in WeSAP and is owned mainly by Procurement and Accounts Payable.

</div>

**Who’s involved:** Buyer / Purchaser · Warehouse Clerk · Accounts Payable Clerk · Finance / AP Manager · Treasury Clerk

<div class="step">

#### <span class="num">1</span> Raise the Purchase Order <span class="role">Buyer / Purchaser · Procurement</span> <span class="systems">WeSAP</span>

Identifies the need, selects the vendor and the materials, and enters the quantities and agreed prices on a new Purchase Order in WeSAP. Saves it to send the formal order to the vendor.

<p class="produces">→ Produces: Purchase Order (status: Open)</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Vendor not set up | Vendor missing or inactive in the master data. | Robot → wait / People |
| Material / item unknown | Item not in the catalog or no material master. | Agent → People |
| Missing or stale price | No agreed price, or price out of date. | Agent |
| Budget exceeded | Cost centre / budget not available for the spend. | People |
| Above approval threshold | PO value needs manager (or higher) sign-off. | People |
| Duplicate PO | Same need already ordered on another PO. | Robot |
| Off-contract purchase | No framework agreement covers the buy. | Agent → People |

</div>

<div class="step">

#### <span class="num">2</span> Post the Goods Receipt <span class="role">Warehouse Clerk · Warehouse</span> <span class="systems">WeSAP</span>

When the delivery arrives, checks it against the Purchase Order, counts the quantities received, and posts a Goods Receipt in WeSAP referencing that PO. This records that the goods physically arrived.

<p class="produces">→ Produces: Goods Receipt · PO marked Received</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Partial delivery | Quantity received is less than ordered. | Agent |
| Over-delivery | Received more than ordered, beyond tolerance. | Agent → People |
| Damaged / quality reject | Goods arrive damaged or fail QC. | Agent → People |
| Wrong item delivered | Delivered item differs from the PO. | Agent |
| Early / late delivery | Delivery outside the agreed schedule. | Robot |
| Goods with no PO | Unexpected delivery with no matching order. | Agent → People |
| PO already closed | Goods arrive against a completed/closed PO. | Agent |

</div>

<div class="step">

#### <span class="num">3</span> Register the Supplier Invoice <span class="role">Accounts Payable Clerk · Finance – AP</span> <span class="systems">WeSAP</span>

The vendor's invoice arrives by email or post. The clerk opens the PDF and manually keys the invoice into WeSAP — vendor, amounts and line items — referencing the original PO.

<p class="produces">→ Produces: Supplier Invoice (status: Open)</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Wrong / missing PO ref | Invoice cites no PO or a non-existent one. | Agent |
| Duplicate invoice | Same invoice already entered. | Robot |
| Illegible / incomplete | Missing amounts, tax ID or key fields. | Agent |
| Vendor bank change | Bank details differ from master (fraud risk). | Agent → People |
| Currency mismatch | Invoice currency differs from the PO. | Robot |
| Tax / VAT error | Tax missing or calculated incorrectly. | Agent |
| Non-PO invoice | Services invoice with no PO to match. | Agent → People |

</div>

<div class="step">

#### <span class="num">4</span> 3-way match <span class="role">Accounts Payable Clerk · Finance – AP</span> <span class="systems">WeSAP</span>

Performs the 3-way match by hand: compares the Purchase Order, the Goods Receipt and the Invoice on price and quantity. If everything agrees within tolerance, the invoice is cleared for payment.

<p class="produces">→ Produces: Invoice Matched (within tolerance)</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Price mismatch | Invoice price above PO price beyond tolerance. | Agent → People |
| Quantity mismatch | Invoice qty differs from goods-receipt qty. | Agent |
| Missing goods receipt | No GR posted, so 3-way match can't complete. | Agent |
| Unexpected charges | Freight / fees on the invoice not on the PO. | Agent → People |
| Tax discrepancy | Tax on invoice differs from expected. | Agent |
| Invoice math error | Line totals don't sum to the invoice total. | Robot |
| Rounding outside tolerance | Small differences that breach the band. | Robot |

</div>

<div class="step">

#### <span class="num">5</span> Approve / release <span class="role">Finance / AP Manager · Finance – Credit</span> <span class="systems">WeSAP</span>

Reviews matched (and any resolved) invoices and approves them for payment. Blocked invoices only reach this step once the discrepancy has been fixed and re-matched.

<p class="produces">→ Produces: Invoice Released / Approved</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Approver unavailable | Sign-off stalls (out of office, bottleneck). | People |
| Rejected | Manager rejects; back to investigation. | Agent → People |
| Above authority limit | Exceeds approver's limit; escalate higher. | People |
| Missing documentation | Supporting evidence not attached. | Agent |
| Policy exception | Out-of-tolerance but justified; needs override. | People |

</div>

<div class="step">

#### <span class="num">6</span> Post the payment <span class="role">Treasury Clerk · Treasury</span> <span class="systems">WeSAP</span>

Schedules and executes the outgoing payment to the vendor in WeSAP, which clears the invoice. The document flow is now complete: PO → Goods Receipt → Invoice → Payment.

<p class="produces">→ Produces: Payment posted · Invoice Paid</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Cash-flow hold | Insufficient funds; payment deferred. | People |
| Terms not met | Early/late run; risk of losing a discount. | Agent |
| Bank details unverified | Vendor bank change needs verification. | Agent → People |
| Duplicate-payment risk | Invoice may already have been paid. | Robot |
| Payment rejected | Bank bounces the payment. | Agent |
| Credit note / offset | Credit note or deduction to apply first. | Agent |
| Blocked vendor | Vendor flagged (compliance / sanctions). | People |

</div>

## <span class="tag">Process 2</span> Order-to-Cash (O2C) <span class="systems">WeCPQ + WeSAP</span>

<div class="lead">

Order-to-Cash turns a customer quote into delivered goods and collected cash. In this PO-driven model the customer returns their own Purchase Order against the **Sent** quote, and that PO — matched back to the quote — triggers the Sales Order in WeSAP. Fulfilment then runs Delivery → Billing → Payment.

</div>

**Who’s involved:** Sales Representative · Order Administrator · Credit Controller · Warehouse Clerk · Billing Clerk · Accounts Receivable Clerk

**Precondition:** the quote has been sent to the customer and marked **Sent** in WeCPQ (Process 3, step 4).

<div class="callout rule">

QuoteToOrder: when does a quote become Won?

- **As-is (manual):** the Sales Representative marks the quote **Won** when the customer accepts (step 1).
- **To-be (automated):** the robot sets the quote **Won**, and only when validated customer POs cover all its quantities, tracked across POs (N:1, 1:N and N:N). Setting Won happens at the handoff that starts OrderToCash, through an Orchestrator queue. A partly covered quote stays Sent.
- The bot expects **Sent** quotes; Draft, Lost and expired quotes are exceptions that go to human escalation.

</div>

<div class="step">

#### <span class="num">1</span> Confirm won deal / hand over <span class="role">Sales Representative · Sales</span> <span class="systems">WeCPQ</span>

As-is: confirms the deal is won in WeCPQ. The quote is marked Won and locked; its contents (customer, line items, totals) are the agreed basis the customer will reference on their purchase order. To-be: Sales does not mark the quote Won; the robot does it once the customer’s POs cover the quote (step 3).

<p class="produces">→ Produces: Won quote (read-only) in WeCPQ — as-is; to-be the quote stays Sent until covered</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Incomplete quote | Missing info the customer needs to raise their PO. | Agent |
| Customer not in ERP | New customer needs onboarding before an order. | Agent → People |
| Expired / off-list price | Quote price no longer matches the price list. | Agent → People |
| Verbal side terms | Agreed terms not captured on the quote. | People |
| Scope change after win | Customer changes qty / scope after winning. | Agent |

</div>

<div class="step">

#### <span class="num">2</span> Receive the customer's Purchase Order <span class="role">Order Administrator · Procurement</span> <span class="systems">WeSAP</span>

The customer approves internally and emails back their own Purchase Order, quoting the WeCPQ quote reference, to the POIntake mailbox (`pointake@wedemo.example`). The Order Administrator logs the customer PO and links it to the quote. (In the to-be, a bot ingests the PO from the mailbox, accepts PDF, JPG and PNG, and the workflow sends a "PO being processed" confirmation to the PO sender.)

<p class="produces">→ Produces: Customer PO received & logged (linked to quote)</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Missing / late PO | No customer PO yet, or mentioned but not attached; the agent drafts a request, a person approves. | Agent → People |
| Duplicate PO | Same customer PO received more than once. | Robot |
| Wrong quote ref | PO references a quote that does not exist. | Agent → People |
| Missing quote ref | PO cites no quote; the robot matches the lines against the customer’s Sent quotes. | Robot |
| Ambiguous quote match | More than one Sent quote matches a PO with no quote ref. | People (human escalation) |
| Expired quote | PO references a quote past its valid-until date. | People (human escalation) |
| PO for a quote not Sent | PO cites a Draft or Lost quote. | People (human escalation) |
| Invalid / unreadable PO | Format not PDF / JPG / PNG, unreadable scan, or PO number, lines or amounts missing. | People (human escalation) |
| Low-confidence triage | The Email Triage agent cannot classify the email with confidence. | People (human escalation) |

</div>

<div class="step">

#### <span class="num">3</span> Match the customer PO to the quote <span class="role">Order Administrator · Procurement</span> <span class="systems">WeSAP</span>

Verifies the customer PO against the Sent quote — price, quantities, line items and terms must agree before an order is created. Tolerances: **price 2%**, **quantity 0**. Several POs can cover one quote, one PO several quotes, or several POs several quotes (N:1, 1:N, N:N); quantities are tracked across POs. This is the sales-side equivalent of the P2P 3-way match.

<p class="produces">→ Produces: PO matched to quote (ready to order); quote set Won once fully covered (to-be: by the robot)</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Price mismatch | PO price differs from the quoted price by more than 2%. | Agent → People |
| Quantity mismatch | PO quantities differ from the quote (tolerance 0). | Agent |
| Over-ordered across POs | POs together exceed the quoted quantities. | Agent → People |
| Line items differ | PO adds or removes items vs the quote. | Agent → People |
| Terms changed | Payment / delivery terms differ from the quote. | People |
| Currency mismatch | PO currency differs from the quote. | Robot |

</div>

<div class="step">

#### <span class="num">4</span> Create the Sales Order from the customer PO <span class="role">Order Administrator · Procurement</span> <span class="systems">WeSAP</span>

Creates the Sales Order in WeSAP from the matched customer PO, one per PO–quote pair, carrying the customer's PO number and the originating quote reference. Both stay on the order and flow through to the invoice so the customer can reconcile.

<p class="produces">→ Produces: Sales Order (Open) with customer PO number + quote ref</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Transcription error | Wrong qty / price keyed from the PO. | Robot |
| Product discontinued | Ordered item no longer available. | Agent → People |
| Missing master data | Ship-to, bill-to or tax data absent. | Agent |
| Incomplete order | Delivery address or dates missing. | Agent |
| Duplicate order | An order already exists for this PO. | Robot |

</div>

<div class="step">

#### <span class="num">5</span> Credit check <span class="role">Credit Controller · Finance – Credit</span> <span class="systems">WeSAP</span>

Before the order proceeds, reviews the customer's credit limit and current outstanding balance to make sure the company is comfortable extending the credit.

<p class="produces">→ Produces: Credit checked · order may proceed</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Over credit limit | Order pushes the customer past their limit. | Agent → People |
| On credit hold | Customer already blocked for overdue debt. | People |
| No credit history | New customer needs a credit assessment. | Agent → People |
| Prepayment required | Terms must change to secure the order. | People |
| Limit review due | Credit line / insurance needs revisiting. | Agent |

</div>

<div class="step">

#### <span class="num">6</span> Create the Delivery <span class="role">Warehouse Clerk · Warehouse</span> <span class="systems">WeSAP</span>

Picks and ships the goods, then posts an Outbound Delivery in WeSAP, which deducts the items from stock.

<p class="produces">→ Produces: Delivery posted · stock reduced</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Stockout / backorder | Not enough stock to fulfil. | Agent → People |
| Partial shipment | Only part of the order can ship. | Agent |
| Wrong item picked | Pick differs from the order. | Agent |
| Logistics delay | Carrier / shipping delay. | Agent |
| Invalid address | Delivery address fails validation. | Agent |
| Damage / return | Goods damaged in transit; return raised. | Agent → People |

</div>

<div class="step">

#### <span class="num">7</span> Issue the invoice (with customer PO number) <span class="role">Billing Clerk · Finance – AR</span> <span class="systems">WeSAP</span>

Once the goods are delivered, generates the billing document in WeSAP quoting the customer's PO number, so the customer can match the invoice to their own order, and sends it.

<p class="produces">→ Produces: Invoice issued (shows customer PO number)</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Missing customer PO | Invoice lacks the PO ref the customer needs to pay. | Robot |
| Bill ≠ delivery/order | Amount doesn't match what shipped. | Agent |
| Tax determination error | VAT / tax wrong for the transaction. | Agent |
| Currency / price error | Wrong currency or pricing applied. | Robot |
| Partial billing | Bill only for the part delivered. | Agent |
| Credit memo needed | Return / adjustment requires a credit note. | Agent → People |

</div>

<div class="step">

#### <span class="num">8</span> Collect & clear payment <span class="role">Accounts Receivable Clerk · Finance – AR</span> <span class="systems">WeSAP</span>

Monitors the customer account, matches the incoming payment (by their PO / invoice number) against the open invoice, and clears it. Cash is collected and the order is complete.

<p class="produces">→ Produces: Incoming Payment · Order Paid / Cleared</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Short / partial payment | Customer pays less than invoiced. | Agent |
| Overpayment | Customer pays more than due. | Agent |
| Unapplied cash | Payment can't be matched to an invoice. | Agent |
| Deduction / chargeback | Customer withholds part of the payment. | Agent → People |
| Late / non-payment | Overdue; enters dunning / collections. | Agent → People |
| Disputed invoice | Customer withholds a disputed amount. | Agent → People |
| Write-off | Bad debt to be written off. | People |

</div>

## <span class="tag">Process 3</span> Quotation Management (CPQ) <span class="systems">WeCPQ</span>

<div class="lead">

This is the sales process that feeds Order-to-Cash: preparing, pricing and sending a customer quote in WeCPQ. It is owned by Sales, with a manager approval when pricing needs sign-off. Once the quote is marked **Sent**, the customer can order against it — which is where Process 2 begins. In the as-is process Sales then marks it Won; in the to-be the robot does, once the customer’s POs cover it.

</div>

**Who’s involved:** Sales Representative · Sales Manager

<div class="step">

#### <span class="num">1</span> Open customer & start quote <span class="role">Sales Representative · Sales</span> <span class="systems">WeCPQ</span>

Logs into WeCPQ, finds the customer on the dashboard, opens their record and starts a new quote for the opportunity.

<p class="produces">→ Produces: New quote (status: Draft)</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Customer not in system | New prospect not yet set up. | Agent |
| Already quoted | Opportunity has an existing quote. | Robot |
| Missing contact details | No valid contact to quote / send to. | Agent |

</div>

<div class="step">

#### <span class="num">2</span> Configure & price the quote <span class="role">Sales Representative · Sales</span> <span class="systems">WeCPQ</span>

Configures the quote: adds line items (products / vendors, quantities, unit prices), sets the margin percentage, and reviews the calculated subtotal and total.

<p class="produces">→ Produces: Priced quote (Draft)</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Item not in catalog | Product / vendor not available to quote. | Agent → People |
| Missing / stale price | No current price for a line item. | Agent |
| Invalid configuration | Incompatible items combined. | Robot |
| Margin below floor | Margin under policy or negative. | Agent → People |
| Currency issue | Quote currency vs price-list mismatch. | Robot |

</div>

<div class="step">

#### <span class="num">3</span> Approve pricing <span class="role">Sales Manager · Sales</span> <span class="systems">WeCPQ</span>

Where the margin is below policy or the discount is high, reviews the pricing and approves it before the quote can go out. Standard-margin quotes skip this step.

<p class="produces">→ Produces: Pricing approved</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Approval needed | Discount / margin outside policy. | People |
| Approver unavailable | Sign-off stalls. | People |
| Non-standard T&Cs | Legal / finance sign-off required. | People |
| Rejected pricing | Sent back to the rep to rework. | Agent → People |

</div>

<div class="step">

#### <span class="num">4</span> Send the quote <span class="role">Sales Representative · Sales</span> <span class="systems">WeCPQ</span>

Downloads the quote as a PDF and emails it to the customer, then sets the quote status to Sent. Only Sent quotes are accepted by the to-be PO intake.

<p class="produces">→ Produces: Quote PDF sent (status: Sent)</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Email bounce / wrong contact | Quote doesn't reach the customer. | Robot |
| Validity / expiry | Quote lapses before a decision. | Robot |
| Change requested | Customer asks for a revision (new version). | Agent |

</div>

<div class="step">

#### <span class="num">5</span> Record outcome (Won / Lost) <span class="role">Sales Representative · Sales</span> <span class="systems">WeCPQ</span>

Records the outcome: the customer accepts or declines. As-is: the rep marks the quote Won or Lost, and a Won quote becomes read-only and hands over to Order-to-Cash (Process 2). To-be: the rep still records Lost, but Won is set by the robot when validated POs cover the quote, at the OrderToCash handoff.

<p class="produces">→ Produces: Quote Won or Lost</p>

<p class="exc-label">Exceptions that can occur here</p>

| Exception | What happens | Suggested to-be |
|---|---|---|
| Negotiation | Customer counters; revised quote needed. | Agent |
| Partial win | Only some line items accepted. | Agent |
| Expired undecided | Quote expires with no decision. | Robot |
| Lost | Capture loss reason for reporting. | Robot |

</div>
