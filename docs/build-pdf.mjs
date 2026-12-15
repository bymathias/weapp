#!/usr/bin/env node
// Builds docs/*.pdf from docs/src/*.md (npm run docs:pdf).
//
// Source format: Markdown (GFM) with inline HTML for layout. Front matter
// between --- lines sets the cover page: eyebrow, title (| = line break),
// subtitle, chips (| separated), footer. Each `## ` heading starts a new
// page; `<span class="tag">…</span>` in it is the dark section label.
// Layout blocks (cards, steps, callouts) are <div class="…"> elements, with
// blank lines around their Markdown content. Styles: docs/src/style.css.
//
// Renders with headless Chromium/Chrome: CHROME_PATH, else the first of
// chromium, chromium-browser, google-chrome, google-chrome-stable on PATH.

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { marked } from "marked";

const docsDir = dirname(fileURLToPath(import.meta.url));
const srcDir = join(docsDir, "src");
const css = readFileSync(join(srcDir, "style.css"), "utf8");

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  for (const name of ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable"]) {
    try {
      return execFileSync("which", [name], { encoding: "utf8" }).trim();
    } catch {}
  }
  throw new Error("No Chromium/Chrome found: set CHROME_PATH");
}

const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function parse(md) {
  const m = md.match(/^---\n([\s\S]*?)\n---\n/);
  const meta = {};
  if (m) {
    for (const line of m[1].split("\n")) {
      const i = line.indexOf(":");
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return { meta, body: m ? md.slice(m[0].length) : md };
}

function cover(meta) {
  const chips = meta.chips
    ? `<div class="chips">${meta.chips.split("|").map((c) => `<span>${escapeHtml(c.trim())}</span>`).join("")}</div>`
    : "";
  return `<section class="cover">
  <div class="cover-main">
    <div class="eyebrow">${escapeHtml(meta.eyebrow ?? "")}</div>
    <h1>${meta.title.split("|").map((t) => escapeHtml(t.trim())).join("<br>")}</h1>
    <p class="subtitle">${escapeHtml(meta.subtitle ?? "")}</p>
    ${chips}
  </div>
  <div class="cover-footer">${(meta.footer ?? "").split("|").map((t) => escapeHtml(t.trim())).join("<br>")}</div>
</section>`;
}

function render(file) {
  const { meta, body } = parse(readFileSync(file, "utf8"));
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(meta.title?.replace(/\|/g, " ") ?? "")}</title>
<style>${css}</style></head>
<body>${cover(meta)}
<main>${marked.parse(body, { gfm: true })}</main>
</body></html>`;
  return html;
}

const chrome = findChrome();
const tmp = mkdtempSync(join(tmpdir(), "weapp-docs-"));
try {
  const only = process.argv.slice(2);
  for (const name of readdirSync(srcDir).filter((f) => f.endsWith(".md")).sort()) {
    if (only.length && !only.some((o) => name.includes(o))) continue;
    const htmlPath = join(tmp, name.replace(/\.md$/, ".html"));
    const pdfPath = join(docsDir, basename(name, ".md") + ".pdf");
    writeFileSync(htmlPath, render(join(srcDir, name)));
    execFileSync(
      chrome,
      [
        "--headless",
        "--disable-gpu",
        "--no-sandbox",
        "--no-pdf-header-footer",
        `--user-data-dir=${join(tmp, "profile")}`,
        `--print-to-pdf=${pdfPath}`,
        pathToFileURL(htmlPath).href,
      ],
      { stdio: ["ignore", "ignore", "pipe"] }
    );
    console.log(`Wrote ${pdfPath}`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
