// Makes the V5 routes that don't exist yet: each one points at its V4 file, so V5 opens every page.
// To rebuild a page, replace its pointer in V5 with the new page; this script never overwrites one.
//   node scripts/v5-routes.mjs          create what's missing, then show progress
//   node scripts/v5-routes.mjs --check  fail if a V4 route has no V5 one (for CI)
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve("src/app/[auth]");
const V4 = path.join(ROOT, "V4");
const V5 = path.join(ROOT, "V5");
const ROUTE_FILE = /^(page|layout|loading|error|not-found|template|default)\.js$/;
const MARK = "// Not rebuilt for V5 yet: the V4";
const check = process.argv.includes("--check");

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : ROUTE_FILE.test(e.name) ? [path.join(dir, e.name)] : []));
const missing = [];
let pages = 0;
let rebuilt = 0;
for (const from of walk(V4)) {
  const rel = path.relative(V4, from);
  if (rel === "layout.js") continue; // V5/layout.js is its own file
  const to = path.join(V5, rel);
  const kind = path.basename(rel, ".js");
  if (!fs.existsSync(to)) {
    missing.push(rel);
    if (!check) {
      const source = fs.readFileSync(from, "utf8");
      const names = ["default"];
      if (/export const metadata\b/.test(source)) names.push("metadata");
      if (/export (async )?function generateMetadata\b/.test(source)) names.push("generateMetadata");
      const target = `@/app/[auth]/V4/${rel.split(path.sep).join("/").replace(/\.js$/, "")}`;
      // Next needs error files to be client components themselves
      const body = `${kind === "error" ? '"use client";\n\n' : ""}${MARK} ${kind}.\nexport { ${names.join(", ")} } from "${target}";\n`;
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.writeFileSync(to, body);
    }
  }
  if (kind === "page") {
    pages += 1;
    if (fs.existsSync(to) && !fs.readFileSync(to, "utf8").includes(MARK)) rebuilt += 1;
  }
}
if (check && missing.length) {
  console.error(`No V5 route for:\n  ${missing.join("\n  ")}\nRun: node scripts/v5-routes.mjs`);
  process.exit(1);
}
console.log(`${check ? "" : `${missing.length} pointer(s) created. `}${rebuilt} of ${pages} pages rebuilt for V5.`);
