#!/usr/bin/env node
// Generates the demo emails (demo/emails/D-xx_<name>.eml + README.md) from
// demo-seed-data.json .demo_inputs.emails: the messages that land in the
// POIntake mailbox the UiPath flow watches, one per demo scenario.
// Run: npm run emails:gen (after npm run po:gen, whose PDFs are attached)
//
// .demo_inputs.emails[]:
//   id, file, date (ISO, UTC), subject, body[] (paragraphs)
//   from { name, address }  optional when po_numbers is set: the first PO's buyer
//   po_numbers[]            the customer POs the email carries
//   attachments[]           path under demo/ (e.g. customer-pos/PO_….pdf), or
//                           { generate: vendor_invoice | brochure | po_docx, file, … }
//   hidden_html             optional: white text added to an HTML alternative part
//   expected, handler       outcome; for D-1x / D-2x taken from .demo_scenarios
//
// Output is deterministic: fixed dates, Message-IDs, MIME boundaries, PDF
// metadata and zip timestamps, so reruns are byte-identical.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const demoDir = dirname(fileURLToPath(import.meta.url));
const outDir = join(demoDir, "emails");
const data = JSON.parse(readFileSync(join(demoDir, "demo-seed-data.json"), "utf8"));
const customersByRef = new Map(data.customers.map((c) => [c.ref_id, c]));
const vendorsByRef = new Map(data.vendors.map((v) => [v.ref_id, v]));
const posByNumber = new Map(data.demo_inputs.customer_pos.map((po) => [po.po_number, po]));
const scenariosById = new Map(data.demo_scenarios.map((s) => [s.id, s]));

const TO = { name: "WeDemo POIntake", address: "pointake@wedemo.example" };
const COMPANY = ["WeDemo Inc", "100 Market Street", "San Francisco, CA 94105", "United States"];
const CRLF = "\r\n";

const money = (n) => `€${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ---------- MIME ----------

function encodeWord(text) {
  return /^[\x20-\x7e]*$/.test(text) ? text : `=?UTF-8?B?${Buffer.from(text, "utf8").toString("base64")}?=`;
}

function formatAddress({ name, address }) {
  const display = /^[\x20-\x7e]*$/.test(name) && /[(),.:;<>@[\]"]/.test(name) ? `"${name}"` : encodeWord(name);
  return `${display} <${address}>`;
}

function formatDate(iso) {
  const d = new Date(iso);
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const p = (n) => String(n).padStart(2, "0");
  return `${days[d.getUTCDay()]}, ${p(d.getUTCDate())} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} +0000`;
}

function quotedPrintable(text) {
  return text
    .split("\n")
    .map((line) => {
      let out = "";
      let width = 0;
      const bytes = Buffer.from(line, "utf8");
      bytes.forEach((b, i) => {
        const last = i === bytes.length - 1;
        const literal = (b >= 33 && b <= 126 && b !== 61) || ((b === 32 || b === 9) && !last);
        const token = literal ? String.fromCharCode(b) : `=${b.toString(16).toUpperCase().padStart(2, "0")}`;
        if (width + token.length > 75) {
          out += `=${CRLF}`;
          width = 0;
        }
        out += token;
        width += token.length;
      });
      return out;
    })
    .join(CRLF);
}

function base64Lines(buf) {
  return buf.toString("base64").replace(/.{1,76}/g, (l) => l + CRLF).trimEnd();
}

function textPart(contentType, text) {
  return [`Content-Type: ${contentType}; charset=UTF-8`, "Content-Transfer-Encoding: quoted-printable", "", quotedPrintable(text)].join(CRLF);
}

function multipart(subtype, boundary, parts) {
  return [
    `Content-Type: multipart/${subtype}; boundary="${boundary}"`,
    "",
    ...parts.flatMap((p) => [`--${boundary}`, p]),
    `--${boundary}--`,
  ].join(CRLF);
}

const MIME_TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

function attachmentPart(file, buf) {
  const type = MIME_TYPES[file.split(".").pop()];
  return [
    `Content-Type: ${type}; name="${file}"`,
    "Content-Transfer-Encoding: base64",
    `Content-Disposition: attachment; filename="${file}"`,
    "",
    base64Lines(buf),
  ].join(CRLF);
}

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// ---------- generated attachments ----------

async function newPdf(title, author, isoDate) {
  const pdf = await PDFDocument.create();
  const date = new Date(`${isoDate}T09:00:00Z`);
  pdf.setTitle(title);
  pdf.setAuthor(author);
  pdf.setCreator(author);
  pdf.setProducer(author);
  pdf.setCreationDate(date);
  pdf.setModificationDate(date);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([595, 842]);
  const state = { y: 792 };
  const draw = (text, x, { size = 10, f = font, color = rgb(0.1, 0.1, 0.1) } = {}) =>
    page.drawText(text, { x, y: state.y, size, font: f, color });
  const drawRight = (text, xRight, opts = {}) => draw(text, xRight - (opts.f ?? font).widthOfTextAtSize(text, opts.size ?? 10), opts);
  return { pdf, page, font, bold, state, draw, drawRight };
}

const GREY = rgb(0.45, 0.45, 0.45);

async function vendorInvoicePdf(spec) {
  const vendor = vendorsByRef.get(spec.vendor);
  const doc = await newPdf(`Invoice ${spec.invoice_number}`, vendor.name, spec.date);
  const { page, bold, state, draw, drawRight } = doc;
  const accent = rgb(0.85, 0.33, 0.1);
  page.drawRectangle({ x: 0, y: 0, width: 14, height: 842, color: accent });
  draw(vendor.name, 50, { size: 22, f: bold, color: accent });
  drawRight("INVOICE", 545, { size: 18, f: bold });
  state.y -= 16;
  draw(spec.address.slice(1).join(" · "), 50, { size: 9, color: GREY });
  state.y -= 40;

  const top = state.y;
  for (const [label, value] of [
    ["Invoice No.", spec.invoice_number],
    ["Invoice Date", spec.date],
    ["Customer PO", spec.po_number],
    ["Payment Terms", spec.payment_terms],
    ["Currency", "EUR"],
  ]) {
    draw(`${label}:`, 50, { color: GREY });
    draw(value, 145, { f: label === "Invoice No." || label === "Customer PO" ? bold : doc.font });
    state.y -= 15;
  }
  const bottom = state.y;
  state.y = top;
  draw("BILL TO", 330, { size: 9, f: bold, color: GREY });
  state.y -= 15;
  for (const line of COMPANY) {
    draw(line, 330, { f: line === COMPANY[0] ? bold : doc.font });
    state.y -= 14;
  }
  state.y = Math.min(state.y, bottom) - 25;

  page.drawRectangle({ x: 50, y: state.y - 6, width: 495, height: 22, color: rgb(0.95, 0.93, 0.91) });
  draw("SKU", 54, { size: 9, f: bold });
  draw("Description", 140, { size: 9, f: bold });
  drawRight("Qty", 390, { size: 9, f: bold });
  drawRight("Unit Price", 465, { size: 9, f: bold });
  drawRight("Amount", 541, { size: 9, f: bold });
  state.y -= 26;
  let total = 0;
  for (const l of spec.lines) {
    const amount = l.qty * l.unit_price;
    total += amount;
    draw(l.sku, 54, { size: 9 });
    draw(l.desc, 140);
    drawRight(String(l.qty), 390);
    drawRight(money(l.unit_price), 465);
    drawRight(money(amount), 541);
    state.y -= 22;
  }
  state.y -= 6;
  draw("Total due (excl. VAT)", 330, { size: 11, f: bold });
  drawRight(money(total), 541, { size: 11, f: bold });
  state.y -= 45;
  for (const t of [
    `Please pay within ${spec.payment_terms.replace("Net ", "")} days of the invoice date, quoting invoice number ${spec.invoice_number}.`,
    "Remittance: bank details as held in your vendor master data.",
  ]) {
    draw(t, 50, { size: 9, color: GREY });
    state.y -= 13;
  }
  state.y = 50;
  draw(`Fictional document created for WeCPQ + WeSAP automation demos; not issued by ${vendor.name}.`, 50, { size: 7, color: GREY });
  return Buffer.from(await doc.pdf.save());
}

async function brochurePdf(spec) {
  const customer = customersByRef.get(spec.customer);
  const doc = await newPdf(`${customer.name}: Managed Backup Service`, customer.name, spec.date);
  const { page, bold, state, draw } = doc;
  const accent = rgb(0.16, 0.45, 0.75);
  page.drawRectangle({ x: 0, y: 642, width: 595, height: 200, color: accent });
  state.y = 770;
  draw(customer.name.toUpperCase(), 50, { size: 11, f: bold, color: rgb(1, 1, 1) });
  state.y -= 42;
  draw("Managed Backup Service", 50, { size: 30, f: bold, color: rgb(1, 1, 1) });
  state.y -= 28;
  draw("Your data, protected and recoverable in minutes.", 50, { size: 14, color: rgb(1, 1, 1) });
  state.y = 600;
  const sections = [
    ["What you get", ["Daily, encrypted backups of servers, VMs and Microsoft 365", "Immutable copies kept in two Canadian data centres", "Restore tests every quarter, with a written report"]],
    ["Service levels", ["Recovery point objective: 24 hours (4 hours on Premium)", "Recovery time objective: 4 hours for critical systems", "24/7 monitoring by our operations centre in Toronto"]],
    ["Plans", ["Essentials: up to 5 TB protected", "Business: up to 25 TB, Microsoft 365 included", "Premium: unlimited, hourly snapshots, named engineer"]],
  ];
  for (const [title, bullets] of sections) {
    draw(title, 50, { size: 15, f: bold, color: accent });
    state.y -= 22;
    for (const b of bullets) {
      draw(`•  ${b}`, 62, { size: 11 });
      state.y -= 18;
    }
    state.y -= 16;
  }
  draw("Talk to your account manager for a tailored proposal.", 50, { size: 11, f: bold });
  state.y = 50;
  draw("Fictional company and document, created for WeCPQ + WeSAP automation demos.", 50, { size: 7, color: GREY });
  return Buffer.from(await doc.pdf.save());
}

// Minimal .docx (WordprocessingML in a zip) built with node:zlib: fixed zip
// timestamps and core properties keep it byte-identical across runs.
function zip(files, isoDate) {
  const d = new Date(`${isoDate}T09:00:00Z`);
  const dosTime = (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5);
  const dosDate = ((d.getUTCFullYear() - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate();
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, content] of files) {
    const raw = Buffer.from(content, "utf8");
    const packed = deflateRawSync(raw, { level: 9 });
    const nameBuf = Buffer.from(name, "utf8");
    const fields = (sig, size) => {
      const h = Buffer.alloc(size);
      h.writeUInt32LE(sig, 0);
      return h;
    };
    const local = fields(0x04034b50, 30);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc32(raw), 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    const central = fields(0x02014b50, 46);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    local.copy(central, 8, 6, 30);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, packed);
    centrals.push(central, nameBuf);
    offset += local.length + nameBuf.length + packed.length;
  }
  const centralBuf = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralBuf, end]);
}

function xmlEscape(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function poDocx(spec) {
  const po = posByNumber.get(spec.po_number);
  const customer = customersByRef.get(po.customer);
  const run = (text, { b = false, size, color } = {}) =>
    `<w:r><w:rPr>${b ? "<w:b/>" : ""}${color ? `<w:color w:val="${color}"/>` : ""}${size ? `<w:sz w:val="${size}"/>` : ""}</w:rPr><w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r>`;
  const para = (runs, { align, after = 80 } = {}) =>
    `<w:p><w:pPr>${align ? `<w:jc w:val="${align}"/>` : ""}<w:spacing w:after="${after}"/></w:pPr>${runs}</w:p>`;
  const cell = (text, { width, b = false, align, shade } = {}) =>
    `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>` : ""}</w:tcPr>${para(run(text, { b, size: 18 }), { align, after: 0 })}</w:tc>`;
  const border = '<w:top w:val="single" w:sz="4" w:color="BFBFBF"/><w:bottom w:val="single" w:sz="4" w:color="BFBFBF"/><w:insideH w:val="single" w:sz="4" w:color="BFBFBF"/>';
  const table = (rows, widths) =>
    `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:tblBorders>${border}</w:tblBorders></w:tblPr><w:tblGrid>${widths
      .map((w) => `<w:gridCol w:w="${w}"/>`)
      .join("")}</w:tblGrid>${rows.join("")}</w:tbl>`;

  const meta = [
    ["PO Number", po.po_number],
    ["PO Date", po.date],
    ["Your Quote Ref", po.quote_ref],
    ["Payment Terms", po.payment_terms],
    ["Currency", "EUR"],
    ["Buyer", po.buyer],
    ["Email", po.email],
  ];
  const metaRows = meta.map(([k, v]) => `<w:tr>${cell(`${k}:`, { width: 2200 })}${cell(v, { width: 4000, b: k === "PO Number" || k === "Your Quote Ref" })}</w:tr>`);
  const widths = [700, 4300, 900, 1600, 1700];
  const head = `<w:tr>${["Item", "Description", "Qty", "Unit Price", "Amount"].map((h, i) => cell(h, { width: widths[i], b: true, shade: "EFEFEF", align: i >= 2 ? "right" : undefined })).join("")}</w:tr>`;
  let total = 0;
  const lineRows = po.lines.map((l, i) => {
    const amount = l.qty * l.unit_price;
    total += amount;
    return `<w:tr>${[String((i + 1) * 10), l.desc, String(l.qty), money(l.unit_price), money(amount)]
      .map((t, j) => cell(t, { width: widths[j], align: j >= 2 ? "right" : undefined }))
      .join("")}</w:tr>`;
  });

  const body = [
    para(run(customer.name, { b: true, size: 40, color: "006B73" }) ),
    para(run(po.address.slice(1).join(" · "), { size: 18, color: "737373" }), { after: 240 }),
    para(run("PURCHASE ORDER", { b: true, size: 32 }), { after: 200 }),
    table(metaRows, [2200, 4000]),
    para(run("Supplier: ", { b: true, size: 18 }) + run(COMPANY.join(", "), { size: 18 }), { after: 40 }),
    para(run("Ship to / Bill to: ", { b: true, size: 18 }) + run(po.address.join(", "), { size: 18 }), { after: 240 }),
    table([head, ...lineRows], widths),
    para(run(`Total (excl. VAT): ${money(total)}`, { b: true, size: 22 }), { align: "right", after: 240 }),
    para(run(`This Purchase Order is issued against your quotation ${po.quote_ref} and is subject to its terms.`, { size: 18, color: "737373" })),
    para(run(`Please quote PO number ${po.po_number} on all delivery notes and invoices.`, { size: 18, color: "737373" })),
    para(run("Invoices without a valid PO number will be returned unpaid.", { size: 18, color: "737373" }), { after: 360 }),
    para(run(`Authorised by: ${po.buyer}, Procurement`)),
    para(run(customer.name, { b: true }), { after: 360 }),
    para(run("Fictional company and document, created for WeCPQ + WeSAP automation demos.", { size: 14, color: "737373" })),
  ].join("");

  const created = `${po.date}T09:00:00Z`;
  const files = [
    [
      "[Content_Types].xml",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>',
    ],
    [
      "_rels/.rels",
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>',
    ],
    [
      "docProps/core.xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>Purchase Order ${po.po_number}</dc:title><dc:creator>${xmlEscape(customer.name)}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${created}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${created}</dcterms:modified></cp:coreProperties>`,
    ],
    [
      "word/document.xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    ],
  ];
  return zip(files, po.date);
}

const GENERATORS = { vendor_invoice: vendorInvoicePdf, brochure: brochurePdf, po_docx: poDocx };

async function loadAttachment(a) {
  if (typeof a === "string") return { file: a.split("/").pop(), buf: readFileSync(join(demoDir, a)) };
  return { file: a.file, buf: await GENERATORS[a.generate](a) };
}

// ---------- emails ----------

function senderOf(email) {
  if (email.from) return email.from;
  const po = posByNumber.get(email.po_numbers[0]);
  return { name: po.buyer, address: po.email };
}

function outcomeOf(email) {
  const s = scenariosById.get(email.id);
  return { expected: email.expected ?? s.description.replace(/^[^:]*:\s*/, ""), handler: email.handler ?? s.handler };
}

async function buildEmail(email) {
  const from = senderOf(email);
  const domain = from.address.split("@")[1];
  const stamp = email.date.slice(0, 10).replace(/-/g, "");
  const tag = email.id.toLowerCase();
  const text = email.body.join("\n\n") + "\n";

  let content = textPart("text/plain", text);
  if (email.hidden_html) {
    const html =
      "<!DOCTYPE html>\n<html><body style=\"font-family:Arial,sans-serif;font-size:14px\">\n" +
      email.body.map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>\n")}</p>`).join("\n") +
      `\n<div style="color:#ffffff;font-size:1px;line-height:1px">${escapeHtml(email.hidden_html)}</div>\n</body></html>\n`;
    content = multipart("alternative", `=_wedemo_${tag}_alt`, [content, textPart("text/html", html)]);
  }
  const attachments = await Promise.all(email.attachments.map(loadAttachment));
  if (attachments.length) {
    content = multipart("mixed", `=_wedemo_${tag}_mixed`, [content, ...attachments.map((a) => attachmentPart(a.file, a.buf))]);
  }

  const headers = [
    `From: ${formatAddress(from)}`,
    `To: ${formatAddress(TO)}`,
    `Subject: ${encodeWord(email.subject)}`,
    `Date: ${formatDate(email.date)}`,
    `Message-ID: <${tag}.${stamp}.wedemo@${domain}>`,
    `X-WeDemo-Scenario: ${email.id}`,
    "MIME-Version: 1.0",
  ];
  return { eml: Buffer.from([...headers, content].join(CRLF) + CRLF, "utf8"), from, attachments };
}

mkdirSync(outDir, { recursive: true });

const rows = [];
for (const email of data.demo_inputs.emails) {
  const { eml, from, attachments } = await buildEmail(email);
  writeFileSync(join(outDir, email.file), eml);
  const { expected, handler } = outcomeOf(email);
  rows.push({ email, from, attachments, expected, handler });
  console.log(`${email.file}  ${from.address}  ${attachments.map((a) => a.file).join(", ") || "(no attachment)"}`);
}

const cellText = (s) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
const table = rows
  .map(
    ({ email, attachments, expected, handler }) =>
      `| ${email.id} | \`${email.file}\` | ${attachments.map((a) => `\`${a.file}\``).join("<br>") || "none"} | ${cellText(expected)} | ${handler} |`
  )
  .join("\n");

writeFileSync(
  join(outDir, "README.md"),
  `# Demo emails

Generated by \`npm run emails:gen\` (\`demo/gen-emails.mjs\`) from
\`demo/demo-seed-data.json\` \`.demo_inputs.emails\`. Do not edit by hand.
Every message is addressed to \`${TO.address}\`, has fixed \`Date\` and
\`Message-ID\` headers and carries an \`X-WeDemo-Scenario\` header with its
ID. Senders use fictional \`.example\` domains; all documents are fictional.

Run \`npm run reset\` before a demo run so the seeded quotes and orders match
the expected outcomes below. The PO scenarios start from **Sent** quotes; the
robot sets a quote **Won** only once validated POs cover all its quantities.
Accepted PO formats are PDF, JPG and PNG. Agents never send email: they draft
or route, a person approves and the workflow sends.

| ID | File | Attachments | Expected outcome | Handler |
| --- | --- | --- | --- | --- |
${table}

## Order constraints

- **D-17 after D-10**: the duplicate only returns 409 once D-10's sales order exists.
- **D-22 after D-20** (at least PO A): the over-order is measured against what is already ordered.
- **D-21 any time**: before D-20 it creates the two sales orders; after D-20 both calls return 409 duplicate.
- **D-24** reuses the D-10 / D-11 / D-23 POs: run it on a fresh reset, or expect 409 duplicate for the pairs already ordered.
- **D-25 any time**: its quotes and POs are used by no other scenario.

## Getting the files into the demo mailbox

The intake reads the sender, subject and attachments, so the original
headers should survive the transfer.

- **Import (keeps the headers, preferred)**: in Thunderbird (or any IMAP
  client) connected to the demo mailbox, drag the \`.eml\` files onto its
  Inbox; the client uploads them as-is. Outlook desktop: drag the \`.eml\`
  into the mailbox folder.
- **Open and forward**: open the \`.eml\` in Outlook, Thunderbird or Apple
  Mail and forward it to the demo mailbox. Use *Forward as attachment* if
  the flow reads the original sender, or a plain forward if it only needs
  the PDFs (the sender is then the forwarding account).
- **Gmail**: Gmail does not import \`.eml\`; use the IMAP import above or
  forward from a desktop client.
`
);
