// End-to-end verification of the Cloudflare Worker MCP server (200 open-source, MIT-licensed styles)
import assert from "node:assert/strict";
import worker from "./src/index.ts";

const BASE = "https://web-design-styles-mcp.example.workers.dev";

async function rpc(method, params = {}, headers = {}, id = 1) {
  const req = new Request(`${BASE}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  const res = await worker.fetch(req);
  assert.equal(res.status, 200);
  return { res, data: await res.json() };
}

// 1. initialize
const { data: init } = await rpc("initialize", { protocolVersion: "2025-03-26" });
assert.equal(init.result.protocolVersion, "2025-03-26");
assert.equal(init.result.serverInfo.name, "web-design-styles-mcp");
assert.ok(init.result.instructions.includes("200 curated"));
assert.ok(init.result.instructions.includes("MIT"));
console.log("✓ initialize:", init.result.serverInfo.name, init.result.protocolVersion);

// 2. notifications/initialized (no id -> 202 Accepted)
const notifRes = await worker.fetch(
  new Request(`${BASE}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
  })
);
assert.equal(notifRes.status, 202);
console.log("✓ notifications/initialized: 202 Accepted");

// 3. tools/list (4 tools, no tier mentions)
const { data: toolsList } = await rpc("tools/list");
assert.deepEqual(
  toolsList.result.tools.map((t) => t.name),
  ["list_design_styles", "get_design_style", "preview_design_style", "recommend_design_style"]
);
assert.ok(
  toolsList.result.tools.every((t) => !/\b(tier|pro|vault)\b/i.test(t.description))
);
assert.ok(
  toolsList.result.tools.some((t) => /no auth/i.test(t.description))
);
console.log("✓ tools/list:", toolsList.result.tools.map((t) => t.name).join(", "));

// 4. list_design_styles (200 styles ordered 01..200)
const { data: allStyles } = await rpc("tools/call", {
  name: "list_design_styles",
  arguments: {},
});
const parsedList = JSON.parse(allStyles.result.content[0].text);
assert.equal(parsedList.count, 200);
assert.equal(parsedList.total_available, 200);
assert.equal(parsedList.styles[0].number, "01");
assert.equal(parsedList.styles[199].number, "200");
assert.ok(parsedList.styles[0].typography);
assert.ok(parsedList.styles[0].preview_url);
assert.ok(!parsedList.styles[0].locked);
console.log("✓ list_design_styles: 200 styles ordered 01..200");

// 5. list_design_styles filtered by dark theme & category
const { data: darkStyles } = await rpc("tools/call", {
  name: "list_design_styles",
  arguments: { theme: "dark" },
});
const parsedDark = JSON.parse(darkStyles.result.content[0].text);
assert.ok(parsedDark.count > 0 && parsedDark.styles.every((s) => s.theme === "dark"));

const { data: tactileStyles } = await rpc("tools/call", {
  name: "list_design_styles",
  arguments: { category: "tactile" },
});
const parsedTactile = JSON.parse(tactileStyles.result.content[0].text);
assert.ok(
  parsedTactile.count > 10 &&
    parsedTactile.styles.every((s) => Array.isArray(s.categories) && s.categories.includes("tactile"))
);
console.log("✓ list_design_styles (dark:", parsedDark.count, "| category=tactile:", parsedTactile.count + ")");

// 6. get_design_style (html, tailwind, css-vars)
const { data: style01 } = await rpc("tools/call", {
  name: "get_design_style",
  arguments: { style: "01" },
});
const style01Text = style01.result.content[0].text;
assert.ok(style01Text.includes("Swiss International Typographic"));
assert.ok(style01Text.includes("<!doctype html>"));

const { data: tailwind11 } = await rpc("tools/call", {
  name: "get_design_style",
  arguments: { style: "11", format: "tailwind" },
});
assert.ok(tailwind11.result.content[0].text.includes("@theme {"));

const { data: cssVars11 } = await rpc("tools/call", {
  name: "get_design_style",
  arguments: { style: "11", format: "css-vars" },
});
assert.ok(cssVars11.result.content[0].text.includes(":root {"));
assert.ok(!cssVars11.result.content[0].text.includes("<!doctype html>"));

const { data: shadcn171 } = await rpc("tools/call", {
  name: "get_design_style",
  arguments: { style: "171", format: "shadcn" },
});
const shadcnText = shadcn171.result.content[0].text;
assert.ok(shadcnText.includes("Claude Warm Parchment"));
assert.ok(shadcnText.includes("--background:"));
assert.ok(shadcnText.includes("--primary:"));
assert.ok(shadcnText.includes("@theme inline"));

const { data: style200 } = await rpc("tools/call", {
  name: "get_design_style",
  arguments: { style: "200" },
});
assert.ok(style200.result.content[0].text.includes("Celestial Orrery Midnight"));

const { data: style201Missing } = await rpc("tools/call", {
  name: "get_design_style",
  arguments: { style: "201" },
});
assert.equal(style201Missing.result.isError, true);
console.log("✓ get_design_style (01 html, 11 tailwind/css-vars, 171 shadcn, 200 html) & 201 absent verified");

// 6b. preview_design_style (SVG thumbnail + key facts)
const { data: preview01 } = await rpc("tools/call", {
  name: "preview_design_style",
  arguments: { style: "01" },
});
const preview = JSON.parse(preview01.result.content[0].text);
assert.equal(preview.id, "01-swiss-international-typographic");
assert.ok(preview.name);
assert.ok(preview.theme === "light" || preview.theme === "dark");
assert.ok(preview.preview_url.endsWith("/styles/01-swiss-international-typographic"));
assert.ok(preview.preview_svg.startsWith("<svg"));
assert.ok(preview.preview_svg.includes("</svg>"));
assert.ok(preview.palette.length >= 3);

const { data: previewMissing } = await rpc("tools/call", {
  name: "preview_design_style",
  arguments: { style: "999" },
});
assert.equal(previewMissing.result.isError, true);
console.log("✓ preview_design_style: SVG thumbnail + key facts (01 ok, 999 -> isError)");

// 7. recommend_design_style
const { data: rec } = await rpc("tools/call", {
  name: "recommend_design_style",
  arguments: {
    project_description: "developer CLI terminal tool with monospace green aesthetic",
  },
});
assert.ok(rec.result.content[0].text.includes("03-pixel-mono-retro-tech"));
assert.ok(rec.result.content[0].text.includes("[OPEN SOURCE]"));
console.log("✓ recommend_design_style: ranked 03-pixel-mono-retro-tech #1");

// 8. resources/list (200) & resources/read & prompts/get
const { data: resList } = await rpc("resources/list");
assert.equal(resList.result.resources.length, 200);
const { data: resRead } = await rpc("resources/read", {
  uri: "design://styles/16-blockframe-neobrutalist",
});
assert.ok(resRead.result.contents[0].text.includes("BlockFrame"));

const { data: promptGet } = await rpc("prompts/get", {
  name: "apply_design_style",
  arguments: { style: "04", target: "my portfolio" },
});
assert.ok(promptGet.result.messages[0].content.text.includes("Tactile Hardware Receipt"));
console.log("✓ resources/list (200), resources/read, prompts/get verified");

// 9. HTTP GET /, /health, /styles, /styles/01 (200), /styles/201 (404)
const healthRes = await worker.fetch(new Request(`${BASE}/health`));
assert.equal(healthRes.status, 200);
const healthJson = await healthRes.json();
assert.equal(healthJson.styles, 200);
assert.equal(healthJson.license, "MIT");

const homeRes = await worker.fetch(new Request(`${BASE}/`));
assert.equal(homeRes.status, 200);
const homeHtml = await homeRes.text();
assert.ok(homeHtml.includes("200 CURATED"));
assert.ok(homeHtml.includes('src="/styles/01-swiss-international-typographic"'));
assert.ok(homeHtml.includes("style-thumb")); // per-card SVG thumbnail
assert.ok(homeHtml.includes("MIT"));
assert.ok(!homeHtml.includes("PRO 🔒"));
assert.ok(!homeHtml.includes("OPEN CORE"));
assert.ok(!homeHtml.includes("Private Pro Vault"));
assert.ok(!homeHtml.includes("Request Additional Details"));

const stylesJsonRes = await worker.fetch(new Request(`${BASE}/styles`));
assert.equal(stylesJsonRes.status, 200);
const stylesJson = await stylesJsonRes.json();
assert.equal(stylesJson.length, 200);
assert.ok(stylesJson[0].preview_url);

const preview01Res = await worker.fetch(new Request(`${BASE}/styles/01`));
assert.equal(preview01Res.status, 200);
assert.ok((await preview01Res.text()).includes("Swiss International Typographic — Spec Sheet"));

// 200 styles live at their URLs; 201 does not
const missingRes = await worker.fetch(new Request(`${BASE}/styles/201`));
assert.equal(missingRes.status, 404);

console.log("✓ HTTP /, /health (200, MIT), /styles (200), /styles/01 (200), /styles/201 (404) verified");

// 10. GET /mcp SSE 405 fix, GET /mcp JSON discovery, and GET /robots.txt
const sseGetRes = await worker.fetch(
  new Request(`${BASE}/mcp`, {
    method: "GET",
    headers: { Accept: "text/event-stream" },
  })
);
assert.equal(sseGetRes.status, 405);
assert.ok((sseGetRes.headers.get("Allow") || "").includes("POST"));

const infoGetRes = await worker.fetch(
  new Request(`${BASE}/mcp`, {
    method: "GET",
    headers: { Accept: "application/json" },
  })
);
assert.equal(infoGetRes.status, 200);
assert.equal((await infoGetRes.json()).stylesCount, 200);

const robotsRes = await worker.fetch(new Request(`${BASE}/robots.txt`));
assert.equal(robotsRes.status, 200);
assert.ok((robotsRes.headers.get("Content-Type") || "").includes("text/plain"));
const robotsTxt = await robotsRes.text();
assert.ok(robotsTxt.includes("User-agent: *"));
assert.ok(robotsTxt.includes("Allow: /"));
console.log("✓ GET /mcp (Accept: text/event-stream -> 405), GET /mcp (JSON -> 200), GET /robots.txt (open) verified");

console.log("\nALL 200-STYLE OPEN-SOURCE MCP CHECKS PASSED");
