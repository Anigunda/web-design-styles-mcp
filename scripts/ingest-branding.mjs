/**
 * Bulk branding ingestion — pulls raw Firecrawl branding data from a list of URLs
 * and saves to private/raw-branding.json (local-only, gitignored — never committed)
 * for later design synthesis.
 *
 * OPTIONAL, LOCAL-ONLY tool: it requires the `firecrawl` package
 * (`npm install --no-save firecrawl`) and hits third-party websites.
 * It is never run in CI or the default build, and its output is third-party
 * scraped data that must never be committed.
 *
 * Usage:
 *   node scripts/ingest-branding.mjs                    # uses default URL list
 *   node scripts/ingest-branding.mjs urls.txt           # one URL per line
 *   node scripts/ingest-branding.mjs --interactive      # prompt for URLs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { tools } from "firecrawl";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "private");
const OUT_FILE = path.join(DATA_DIR, "raw-branding.json");

// Ensure private directory exists — this file contains third-party scraped
// brand data and is never committed, ever.
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// Default curated list of distinctive sites to mine
const DEFAULT_URLS = [
  // Distinctive brands with strong visual identities
  "https://www.aesop.com",
  "https://www.ssense.com",
  "https://www.nts.live",
  "https://astrae.studio",
  "https://www.orient-express.com",
  "https://a24films.com",
  "https://www.muji.com",
  "https://www.fritzhansen.com",
  "https://www.toiletpapermagazine.org",
  "https://www.palaceskateboards.com",
  "https://www.patagonia.com",
  "https://toggl.com",
  "https://www.gentlemonster.com",
  "https://www.mschf.com",
  "https://www.lalique.com",
  "https://www.memphis.it",
  "https://www.solarpunkmagazine.com",
  "https://www.polaroid.com",
  "https://www.balenciaga.com",
  "https://www.spacex.com",
  // Add more as needed
];

async function scrapeBranding(url, conversationId) {
  try {
    const result = await tools.firecrawl.firecrawl_scrape({
      url,
      formats: ["branding"],
      onlyMainContent: true,
      maxAge: 0,
      objective: "Extract brand palettes, typography, spacing, components, and personality for design system creation",
      conversationId,
    });
    return { url, success: result.success, branding: result.branding, metadata: result.metadata, error: result.error, warning: result.warning };
  } catch (e) {
    return { url, success: false, error: String(e) };
  }
}

async function main() {
  const args = process.argv.slice(2);
  let urls = DEFAULT_URLS;
  let conversationId = crypto.randomUUID();

  // Parse args
  if (args.includes("--interactive")) {
    console.log("Enter URLs (one per line, empty line to finish):");
    // In non-interactive mode, fall back to defaults
    urls = DEFAULT_URLS;
  } else if (args[0] && !args[0].startsWith("--")) {
    // Read from file
    const filePath = path.resolve(args[0]);
    if (fs.existsSync(filePath)) {
      urls = fs.readFileSync(filePath, "utf8")
        .split("\n")
        .map(l => l.trim())
        .filter(l => l && !l.startsWith("#"));
      console.log(`Loaded ${urls.length} URLs from ${filePath}`);
    } else {
      console.error(`File not found: ${filePath}`);
      process.exit(1);
    }
  }

  console.log(`\n🔍 Ingesting branding from ${urls.length} sites...`);
  console.log(`📝 Conversation ID: ${conversationId}\n`);

  const results = [];
  const batchSize = 8; // Firecrawl rate limits

  for (let i = 0; i < urls.length; i += batchSize) {
    const batch = urls.slice(i, i + batchSize);
    console.log(`Batch ${Math.floor(i/batchSize)+1}/${Math.ceil(urls.length/batchSize)}: ${batch.length} URLs`);

    const batchResults = await Promise.allSettled(batch.map(url => scrapeBranding(url, conversationId)));

    for (const [idx, result] of batchResults.entries()) {
      const url = batch[idx];
      if (result.status === "fulfilled") {
        const r = result.value;
        results.push(r);
        if (r.success && r.branding) {
          console.log(`  ✓ ${url} — ${r.branding.brandName || "brand"} (${r.branding.colorScheme})`);
        } else {
          console.log(`  ✗ ${url} — ${r.error || r.warning || "failed"}`);
        }
      } else {
        results.push({ url, success: false, error: String(result.reason) });
        console.log(`  ✗ ${url} — ${result.reason}`);
      }
    }

    // Small delay between batches
    if (i + batchSize < urls.length) {
      await new Promise(r => setTimeout(r, 1500));
    }
  }

  // Save raw data
  const output = {
    ingestedAt: new Date().toISOString(),
    conversationId,
    totalUrls: urls.length,
    successful: results.filter(r => r.success && r.branding).length,
    results,
  };

  fs.writeFileSync(OUT_FILE, JSON.stringify(output, null, 2));
  console.log(`\n✅ Saved raw branding data to ${OUT_FILE}`);
  console.log(`   ${output.successful}/${urls.length} successful`);

  // Print summary
  console.log("\n📊 Summary:");
  for (const r of results.filter(r => r.success && r.branding)) {
    const b = r.branding;
    console.log(`  ${b.brandName || r.url}: ${b.colorScheme} — colors: ${Object.keys(b.colors || {}).join(", ")}`);
  }
}

main().catch(e => {
  console.error("Fatal:", e);
  process.exit(1);
});