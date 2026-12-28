// Turns docs/guides/accounting/*.md into the PDFs behind "How to use this page" on the accounting
// screens: public/guides/accounting/<page>-instructions.pdf. The other apps' guides work the same way
// from their own folder (docs/guides/facilities → public/guides/facilities).
//
//   node scripts/build-accounting-guides.mjs            all guides
//   node scripts/build-accounting-guides.mjs equity     one
//   node scripts/build-accounting-guides.mjs facilities   one
//
// Prints with the Google Chrome on this machine (or CHROME_PATH). Pictures: the folder's images/
// (fictional demo business only). Markdown understood: #, ##, paragraphs, - and 1. lists (one level of
// nesting), | tables |, ![caption](picture), **bold**, and "> Title | text" boxes.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FOLDERS = { accounting: "BADE accounting guides", facilities: "BADE guides" }; // folder → page footer
const CHROME = process.env.CHROME_PATH || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => fs.existsSync(p));
if (!CHROME) throw new Error("Google Chrome not found: set CHROME_PATH");

const inline = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => inline(c.trim()));

function toHtml(md, src) {
  const lines = md.replace(/\r/g, "").split("\n");
  const out = [];
  let i = 0;
  const list = (tag, re) => {
    out.push(`<${tag}>`);
    while (i < lines.length && re.test(lines[i])) {
      let item = inline(lines[i++].replace(re, ""));
      const sub = [];
      while (i < lines.length && /^\s+- /.test(lines[i])) sub.push(`<li>${inline(lines[i++].replace(/^\s+- /, ""))}</li>`);
      if (sub.length) item += `<ul>${sub.join("")}</ul>`;
      out.push(`<li>${item}</li>`);
    }
    out.push(`</${tag}>`);
  };
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) i++;
    else if (l.startsWith("# ")) { out.push(`<h1>${inline(l.slice(2))}</h1>`); i++; }
    else if (l.startsWith("## ")) { out.push(`<h2>${inline(l.slice(3))}</h2>`); i++; }
    else if (l.startsWith("> ")) {
      const [title, ...text] = l.slice(2).split(" | ");
      out.push(`<aside><b>${inline(title)}</b><p>${inline(text.join(" | "))}</p></aside>`); i++;
    } else if (l.startsWith("![")) {
      const [, alt, file] = l.match(/^!\[(.*?)\]\((.*?)\)/);
      const img = path.join(src, "images", file.replace(/\.png$/, ".jpg"));
      if (fs.existsSync(img)) out.push(`<figure><img src="${pathToFileURL(img)}" alt=""><figcaption>${inline(alt)}, with example figures</figcaption></figure>`);
      else console.warn(`  no picture: ${path.basename(img)}`);
      i++;
    } else if (l.startsWith("|")) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith("|")) rows.push(cells(lines[i++]));
      const [head, , ...body] = rows; // the second row is |---|
      const th = head.some(Boolean) ? `<thead><tr>${head.map((c) => `<th>${c}</th>`).join("")}</tr></thead>` : "";
      out.push(`<table${body.length <= 9 ? ' class="short"' : ""}>${th}<tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
    } else if (/^\d+\. /.test(l)) list("ol", /^\d+\. /);
    else if (l.startsWith("- ")) list("ul", /^- /);
    else { out.push(`<p>${inline(l)}</p>`); i++; }
  }
  return out.join("\n");
}

const css = (footer) => `
@page { size: A4; margin: 17mm 16mm 18mm; @bottom-left { content: "${footer}"; font: 8.5pt "Segoe UI", Arial, sans-serif; color: #667; } @bottom-right { content: "Page " counter(page) " of " counter(pages); font: 8.5pt "Segoe UI", Arial, sans-serif; color: #667; } }
body { font: 10.5pt/1.5 "Segoe UI", Arial, sans-serif; color: #1c1f26; margin: 0; }
h1 { font-size: 22pt; line-height: 1.2; margin: 0 0 8pt; }
h2 { font-size: 13.5pt; margin: 17pt 0 5pt; break-after: avoid; }
p { margin: 5pt 0; } ul, ol { margin: 5pt 0; padding-left: 18pt; } li { margin: 3pt 0; break-inside: avoid; }
table { width: 100%; border-collapse: collapse; margin: 7pt 0 10pt; font-size: 9.6pt; line-height: 1.4; }
th { text-align: left; background: #eef0f4; } th, td { border: 0.6pt solid #ccd1da; padding: 4.5pt 7pt; vertical-align: top; }
p:has(+ table), p:has(+ ol), p:has(+ ul) { break-after: avoid; } table.short, tr { break-inside: avoid; } thead { display: table-header-group; }
aside { background: #f4f6fa; border: 0.6pt solid #ccd1da; border-radius: 5pt; padding: 8pt 11pt; margin: 9pt 0 12pt; break-inside: avoid; } aside p { margin: 2pt 0 0; }
figure { margin: 8pt 0 4pt; break-inside: avoid; } img { display: block; max-width: 100%; max-height: 112mm; border: 0.6pt solid #ccd1da; } figcaption { font-size: 8.5pt; color: #667; }`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bade-guides-"));
const only = process.argv.slice(2);
for (const [folder, footer] of Object.entries(FOLDERS)) {
  const SRC = path.join(ROOT, "docs/guides", folder);
  const OUT = path.join(ROOT, "public/guides", folder);
  fs.mkdirSync(OUT, { recursive: true });
  for (const file of fs.readdirSync(SRC).filter((f) => f.endsWith(".md") && (!only.length || only.includes(f.slice(0, -3))))) {
    const name = file.slice(0, -3);
    const md = fs.readFileSync(path.join(SRC, file), "utf8");
    const html = path.join(tmp, `${name}.html`);
    fs.writeFileSync(html, `<!doctype html><html lang="en"><meta charset="utf-8"><title>${inline(md.match(/^# (.+)$/m)[1])}: instructions</title><style>${css(footer)}</style><body>${toHtml(md, SRC)}</body></html>`);
    const pdf = path.join(OUT, `${name}-instructions.pdf`);
    fs.rmSync(pdf, { force: true });
    const r = spawnSync(CHROME, ["--headless", "--disable-gpu", "--no-pdf-header-footer", `--user-data-dir=${path.join(tmp, "chrome")}`, `--print-to-pdf=${pdf}`, pathToFileURL(html).href], { encoding: "utf8", timeout: 60000 });
    if (!fs.existsSync(pdf)) throw new Error(`${name}: no PDF was made\n${r.stderr}`);
    console.log(`${name}: ${Math.round(fs.statSync(pdf).size / 1024)} KB`);
  }
}
fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
