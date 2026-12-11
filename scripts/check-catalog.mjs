// Catalog integrity check — validates that the public open-source catalog is
// complete and consistent: every number 1..200 present exactly once, no
// duplicate slugs/titles/CSS templates, metadata present, no <script> tags,
// no external URLs, and an honest src/generated-styles.ts.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const STYLES_DIR = path.join(ROOT, "styles");
const METADATA_DIR = path.join(ROOT, "data", "metadata");
const OUT_FILE = path.join(ROOT, "src", "generated-styles.ts");
const TOTAL = 200;

const errors = [];

function getMetadata() {
  const items = [];
  for (const f of fs.readdirSync(METADATA_DIR).filter((f) => f.endsWith(".json")).sort()) {
    const arr = JSON.parse(fs.readFileSync(path.join(METADATA_DIR, f), "utf8"));
    if (!Array.isArray(arr)) {
      errors.push(`Metadata file ${f} must be an array`);
      continue;
    }
    for (const item of arr) items.push(item);
  }
  return items;
}

// 1. Metadata coverage
const metaItems = getMetadata();
const metaByNum = new Map();
for (const it of metaItems) {
  const numStr = String(it.number).padStart(2, "0");
  if (metaByNum.has(numStr)) errors.push(`Duplicate metadata for style ${it.number}`);
  metaByNum.set(numStr, it);
}

// 2. Files: every number 1..200 present exactly once
const files = fs.existsSync(STYLES_DIR)
  ? fs.readdirSync(STYLES_DIR).filter((f) => f.endsWith(".html"))
  : [];
const nums = files.map((f) => parseInt(f.split("-")[0], 10));
for (let i = 1; i <= TOTAL; i++) {
  const count = nums.filter((n) => n === i).length;
  if (count === 0) errors.push(`Missing style number ${i} in styles/`);
  if (count > 1) errors.push(`Duplicate style number ${i} (${count} files)`);
}

const seenIds = new Set();
const seenTitles = new Set();
const seenCssTemplates = new Map();

for (const file of files) {
  const id = file.replace(/\.html$/, "");
  const num = parseInt(file.split("-")[0], 10);
  if (seenIds.has(id)) errors.push(`Duplicate style id: ${id}`);
  seenIds.add(id);

  const meta = metaByNum.get(String(num).padStart(2, "0"));
  if (!meta) {
    errors.push(`${file}: missing metadata entry for number ${num}`);
  } else {
    const expectedId = `${String(num).padStart(2, "0")}-${meta.slug}`;
    if (expectedId !== id) errors.push(`${file}: metadata slug mismatch — expected ${expectedId}`);
    for (const field of ["name", "theme", "palette", "typography", "layoutRules", "bestFor", "keywords"]) {
      if (meta[field] === undefined) errors.push(`${file}: metadata missing "${field}"`);
    }
  }

  const html = fs.readFileSync(path.join(STYLES_DIR, file), "utf8");

  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : "";
  if (!title) errors.push(`${file}: missing <title>`);
  else if (seenTitles.has(title.toLowerCase())) errors.push(`${file}: duplicate <title> "${title}"`);
  else seenTitles.add(title.toLowerCase());

  if (/<script[\s>]/i.test(html)) errors.push(`${file}: contains forbidden <script> tag`);
  const extUrls = (html.match(/https?:\/\/[^\s"'<>)]+/gi) || []).filter((u) => !u.includes("w3.org/2000/svg"));
  if (extUrls.length > 0) errors.push(`${file}: external URLs found: ${extUrls.join(", ")}`);
  if (!/:root\s*\{[\s\S]*?\}/.test(html)) errors.push(`${file}: missing :root block`);
  if (!/<style>[\s\S]*?<\/style>/i.test(html)) errors.push(`${file}: missing <style> block`);
  else {
    const css = (html.match(/<style>([\s\S]*?)<\/style>/i) || ["", ""])[1];
    const normCss = css
      .replace(/:root\s*\{[^}]*\}/, "")
      .replace(/#[0-9a-fA-F]{3,8}/g, "#HEX")
      .replace(/\s+/g, " ")
      .trim();
    const cssHash = crypto.createHash("md5").update(normCss).digest("hex");
    if (seenCssTemplates.has(cssHash)) {
      errors.push(`${file}: duplicate CSS template shared with ${seenCssTemplates.get(cssHash)}`);
    } else {
      seenCssTemplates.set(cssHash, file);
    }
  }
  if (!/class="sub"[^>]*>[\s\S]*?<\/p>/i.test(html)) errors.push(`${file}: missing class="sub" <p>`);
}

// 3. Generated bundle must exist and match the catalog (all 200 styles)
if (fs.existsSync(OUT_FILE)) {
  const gen = fs.readFileSync(OUT_FILE, "utf8");
  const ids = [...gen.matchAll(/^\s*"id":\s*"([^"]+)"/gm)].map((m) => m[1]);
  if (ids.length !== TOTAL) {
    errors.push(`src/generated-styles.ts expected ${TOTAL} styles, found ${ids.length}`);
  } else {
    if (!ids[0].startsWith("01-") || !ids[ids.length - 1].startsWith(`${String(TOTAL).padStart(2, "0")}-`)) {
      errors.push(`src/generated-styles.ts ordering invalid: first=${ids[0]}, last=${ids[ids.length - 1]}`);
    }
  }
} else {
  errors.push("src/generated-styles.ts missing — run npm run build:catalog");
}

if (errors.length > 0) {
  console.error("❌ Catalog Integrity Check FAILED:");
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(`✅ Catalog Integrity Check PASSED — ${files.length}/${TOTAL} styles verified, 0 issues`);
