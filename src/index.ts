import {
  DESIGN_STYLES,
  type DesignStyle,
} from "./generated-styles.ts";

export interface Env {
  // No authentication required: every style is open source.
}

const SERVER_INFO = {
  name: "web-design-styles-mcp",
  version: "2.0.0",
};

const SUPPORTED_PROTOCOLS = ["2025-03-26", "2024-11-05", "2024-10-07"];

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Accept, Authorization, X-API-Key, Mcp-Session-Id, MCP-Protocol-Version",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

/* ---------------- Style Lookup & Formatting ---------------- */

function findStyle(query: string): DesignStyle | undefined {
  const q = (query || "").trim().toLowerCase();
  if (!q) return undefined;
  const padded = /^\d+$/.test(q) ? q.padStart(2, "0") : q;

  return (
    DESIGN_STYLES.find((s) => s.id === q || s.number === padded) ||
    DESIGN_STYLES.find((s) => s.id.startsWith(padded + "-") || s.name.toLowerCase() === q) ||
    DESIGN_STYLES.find(
      (s) =>
        s.id.includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.keywords.some((k) => k.toLowerCase() === q)
    )
  );
}

function toTailwindV4Theme(style: DesignStyle): string {
  const lines: string[] = [];
  const seen = new Set<string>();

  const varRegex = /(--[a-zA-Z0-9_-]+)\s*:\s*([^;]+)/g;
  let match: RegExpExecArray | null;
  while ((match = varRegex.exec(style.cssVariables)) !== null) {
    const rawName = match[1].replace(/^--/, "");
    const val = match[2].trim();
    let twName: string;
    if (/^(sans|mono|disp|serif|display|body|font)/.test(rawName)) {
      twName = rawName.startsWith("font-") ? `--${rawName}` : `--font-${rawName}`;
    } else if (val.startsWith("#") || val.startsWith("rgb") || val.startsWith("hsl")) {
      twName = rawName.startsWith("color-") ? `--${rawName}` : `--color-${rawName}`;
    } else {
      twName = `--${rawName}`;
    }
    if (!seen.has(twName)) {
      seen.add(twName);
      lines.push(`  ${twName}: ${val};`);
    }
  }

  for (const p of style.palette) {
    const slug = p.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const twColor = `--color-palette-${slug}`;
    if (!seen.has(twColor) && (p.hex.startsWith("#") || p.hex.startsWith("rgb"))) {
      seen.add(twColor);
      lines.push(`  ${twColor}: ${p.hex.split(/\s+/)[0]};`);
    }
  }

  return `@theme {\n${lines.join("\n")}\n}`;
}

type ExportFormat = "html" | "css-vars" | "tailwind" | "shadcn";

type StyleCategory =
  | "tactile"
  | "saas"
  | "editorial"
  | "retro"
  | "brutalist"
  | "minimal"
  | "industrial"
  | "cultural";

const STYLE_CATEGORY_PATTERNS: Record<StyleCategory, RegExp> = {
  tactile:
    /\b(clay|neumorph|glass|liquid|frosted|acrylic|jelly|plastic|inflatable|ceramic|porcelain|titanium|mercury|chrome|holographic|silicone|velvet|quilted|crystal|amber|resin|origami|embossed|letterpress|voxel|kintsugi|stained-glass|denim|stitch|terracotta|plaster|brass|vellum|copper|etched|travertine|marbled|alloy|rattan|linen|leather|skeuomorph|receipt|tactile|3d)\b/i,
  saas:
    /\b(saas|developer|dashboard|linear|stripe|notion|vercel|raycast|figma|arc|claude|visionos|spatial|supabase|framer|webflow|duolingo|gumroad|airbnb|bento|fintech|obsidian|ide|solarized|workspace|startup|ai|app)\b/i,
  editorial:
    /\b(editorial|magazine|broadsheet|print|book|monocle|kinfolk|criterion|wired|economist|opera|venetian|eink|kindle|paper|zine|gallery|museum|typographic|swiss|press|folio|journal|literary|newsprint)\b/i,
  retro:
    /\b(retro|pixel|8-?bit|nes|win98|windows98|mac|arcade|crt|phosphor|synthwave|outrun|vaporwave|y2k|frutiger|amiga|teletext|dos|cassette|gameboy|palm|aqua|sgi|irix|solaris|walkman|polaroid|airline|boarding|oscilloscope|vintage|90s|80s)\b/i,
  brutalist:
    /\b(brutalist|neobrutalist|blockframe|bauhaus|punk|xerox|rave|zine|halftone|acid|streetwear|redline|monolith|pop-brutalist|underground)\b/i,
  minimal:
    /\b(minimal|zen|monochrome|calm|scandinavian|scandi|nordic|wabi-sabi|gallery|eink|kindle|spa|travertine|matcha|vellum|clean|quiet)\b/i,
  industrial:
    /\b(industrial|hardware|braun|teenage-engineering|nothing|dot-matrix|aviation|cockpit|submarine|observatory|nuclear|scada|blueprint|pcb|circuit|telemetry|ekg|radar|sonar|aerospace|automotive|carbon|foundry|metro|wayfinding|weather|instrument|horology|micrographic|technical|eurorack|modular)\b/i,
  cultural:
    /\b(japanese|izakaya|ukiyo|kyoto|korean|hangul|moroccan|riad|zellige|indian|block-print|chinese|celadon|azulejo|lisbon|talavera|mexican|african|mudcloth|tartan|delftware|art-deco|art-nouveau|neoclassical|gothic|cathedral|celestial|orrery|tarot|astrology|botanical|riviera|patisserie|parisian|desert|adobe|maritime)\b/i,
};

function getStyleCategories(style: DesignStyle): StyleCategory[] {
  const hay = [
    style.id,
    style.name,
    style.description,
    style.motif,
    ...style.bestFor,
    ...style.keywords,
  ].join(" ");
  const matched = (Object.keys(STYLE_CATEGORY_PATTERNS) as StyleCategory[]).filter((cat) =>
    STYLE_CATEGORY_PATTERNS[cat].test(hay)
  );
  return matched.length > 0 ? matched : ["editorial"];
}

function toShadcnTheme(style: DesignStyle): string {
  const swatches = style.palette
    .map((p) => ({ ...p, hex: shortHex(p.hex) }))
    .filter((p) => /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(p.hex));
  const byLum = [...swatches].sort((a, b) => hexLuminance(b.hex) - hexLuminance(a.hex));
  const bySat = [...swatches].sort((a, b) => hexSaturation(b.hex) - hexSaturation(a.hex));

  const isLight = style.theme === "light";
  const bg = isLight ? (byLum[0]?.hex ?? "#FFFFFF") : (byLum[byLum.length - 1]?.hex ?? "#0B0B0C");
  const fg = isLight ? (byLum[byLum.length - 1]?.hex ?? "#111111") : (byLum[0]?.hex ?? "#F4F4F5");
  const card = isLight
    ? (byLum[1]?.hex && byLum[1].hex !== fg ? byLum[1].hex : bg)
    : (byLum[byLum.length - 2]?.hex && byLum[byLum.length - 2].hex !== fg ? byLum[byLum.length - 2].hex : "#16161A");
  const primary = bySat[0]?.hex ?? (isLight ? "#111111" : "#FFFFFF");
  const primaryFg = hexLuminance(primary) < 0.55 ? "#FFFFFF" : "#0A0A0A";
  const secondary = bySat[1] && bySat[1].hex !== primary ? bySat[1].hex : card;
  const secondaryFg = hexLuminance(secondary) < 0.55 ? "#FFFFFF" : "#0A0A0A";
  const mutedFg = isLight ? "#5C5C5C" : "#A1A1AA";
  const border = /0px|brutalist|swiss/i.test(style.id + " " + style.layoutRules.join(" "))
    ? fg
    : isLight
      ? "#E2E2E0"
      : "#27272A";
  const radius = /0px|zero border-radius|brutalist|swiss/i.test(style.layoutRules.join(" "))
    ? "0rem"
    : /clay|pill|glass|balloon|jelly|bubble|spa|playful/i.test(style.id)
      ? "1rem"
      : "0.5rem";

  return `/* Drop into app/globals.css — shadcn/ui + Tailwind v4 (${style.id}) */
:root {
  --background: ${bg};
  --foreground: ${fg};
  --card: ${card};
  --card-foreground: ${fg};
  --popover: ${card};
  --popover-foreground: ${fg};
  --primary: ${primary};
  --primary-foreground: ${primaryFg};
  --secondary: ${secondary};
  --secondary-foreground: ${secondaryFg};
  --muted: ${card};
  --muted-foreground: ${mutedFg};
  --accent: ${primary};
  --accent-foreground: ${primaryFg};
  --destructive: #DC2626;
  --destructive-foreground: #FFFFFF;
  --border: ${border};
  --input: ${border};
  --ring: ${primary};
  --radius: ${radius};
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --radius-sm: calc(var(--radius) - 2px);
  --radius-md: var(--radius);
  --radius-lg: calc(var(--radius) + 4px);
}`;
}

function formatStyleBlueprint(
  style: DesignStyle,
  includeHtml = true,
  format: ExportFormat = "html"
): string {
  const paletteLines = style.palette
    .map((p) => `- **${p.name}** (\`${p.hex}\`) — ${p.role}`)
    .join("\n");
  const ruleLines = style.layoutRules.map((r) => `- ${r}`).join("\n");

  let md = `# Style ${style.number}: ${style.name} (\`${style.id}\`)

> ${style.description}

- **Theme**: ${style.theme}
- **Best for**: ${style.bestFor.join(", ")}
- **Typography**: ${style.typography}

## Color Palette
${paletteLines}

## CSS Custom Properties (\`:root\`)
\`\`\`css
:root {
  ${style.cssVariables}
}
\`\`\`

## Structural & Layout Laws
${ruleLines}

## Agent Implementation Guidelines
1. **Use the exact tokens**: Copy the \`:root\` variables and font stacks above directly into your stylesheet.
2. **Preserve the user's real sections**: Map all of the user's actual content (hero, metrics, case studies, features, tables, timeline, footer) into this design language — do NOT leave placeholder showcase text or dummy stats.
3. **Honor the border & shadow physics**: Follow the exact border widths, radii, and shadow rules defined in the reference CSS below.
4. **Zero external dependencies**: Keep system font stacks and pure CSS effects so the output works offline and loads instantaneously.
`;

  if (format === "css-vars") {
    return md;
  }

  if (format === "tailwind") {
    md += `\n## Tailwind v4 \`@theme\` Tokens\n\`\`\`css\n${toTailwindV4Theme(style)}\n\`\`\`\n\n## Reference Stylesheet\n\`\`\`css\n${style.css}\n\`\`\`\n`;
    return md;
  }

  if (format === "shadcn") {
    md += `\n## shadcn/ui \`globals.css\` Tokens\n\`\`\`css\n${toShadcnTheme(style)}\n\`\`\`\n\n## Reference Stylesheet\n\`\`\`css\n${style.css}\n\`\`\`\n`;
    return md;
  }

  if (includeHtml) {
    md += `\n## Complete Reference HTML & CSS Showcase\n\`\`\`html\n${style.html}\n\`\`\`\n`;
  } else {
    md += `\n## Reference Stylesheet\n\`\`\`css\n${style.css}\n\`\`\`\n`;
  }

  return md;
}

/* -------------------- Auto-generated SVG preview -------------------- */

function hexLuminance(hex: string): number {
  const c = hex.replace("#", "");
  const r = parseInt(c.slice(0, 2), 16) / 255;
  const g = parseInt(c.slice(2, 4), 16) / 255;
  const b = parseInt(c.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function hexSaturation(hex: string): number {
  const c = hex.replace("#", "");
  const r = parseInt(c.slice(0, 2), 16) / 255;
  const g = parseInt(c.slice(2, 4), 16) / 255;
  const b = parseInt(c.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function shortHex(hex: string): string {
  return hex.split(/\s+/)[0];
}

/** Tiny deterministic SVG schematic of a style, derived from its own palette. */
function stylePreviewSvg(style: DesignStyle): string {
  const swatches = style.palette
    .map((p) => ({ ...p, hex: shortHex(p.hex) }))
    .filter((p) => /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(p.hex));
  const byLum = [...swatches].sort((a, b) => hexLuminance(b.hex) - hexLuminance(a.hex));
  const bySat = [...swatches].sort((a, b) => hexSaturation(b.hex) - hexSaturation(a.hex));

  const bg = style.theme === "light" ? (byLum[0]?.hex ?? "#F2EFE7") : (byLum[byLum.length - 1]?.hex ?? "#141414");
  const ink = style.theme === "light" ? (byLum[byLum.length - 1]?.hex ?? "#1D2430") : (byLum[0]?.hex ?? "#F2E3CB");
  const accent = bySat[0]?.hex ?? "#C1432F";
  const accent2 = bySat[1] && bySat[1].hex !== accent ? bySat[1].hex : accent;

  const words = style.name.trim().split(/\s+/);
  const line1 = words[0] || style.name;
  const line2Raw = words.slice(1).join(" ");
  const line2 = line2Raw.length > 24 ? line2Raw.slice(0, 23).trim() + "…" : line2Raw;

  const W = 320;
  const H = 180;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(
    style.name
  )} preview">
  <rect width="${W}" height="${H}" fill="${bg}"/>
  <rect width="${W}" height="14" fill="${ink}"/>
  <rect x="0" y="14" width="18" height="${H - 14}" fill="${accent2}"/>
  <rect x="26" y="28" width="92" height="38" fill="${accent}"/>
  <rect x="194" y="28" width="100" height="38" fill="${ink}"/>
  <text x="26" y="84" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9" font-weight="700" letter-spacing="1.5" fill="${ink}">STYLE ${style.number} · ${style.theme.toUpperCase()}</text>
  <text x="26" y="112" font-family="Helvetica, Arial, sans-serif" font-size="20" font-weight="800" letter-spacing="-0.5" fill="${ink}">${esc(line1)}</text>
  <text x="26" y="132" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700" letter-spacing="0.3" fill="${accent}">${esc(line2)}</text>
  <rect x="26" y="144" width="${W - 46}" height="10" fill="${ink}"/>
  <rect x="26" y="158" width="${Math.round((W - 46) * 0.6)}" height="12" fill="${accent}" opacity="0.9"/>
  <rect x="${W - 96}" y="144" width="74" height="26" fill="${accent2}"/>
  <text x="${W - 90}" y="161" font-family="ui-monospace, Menlo, monospace" font-size="9" font-weight="700" fill="${bg}">${style.theme.toUpperCase()}</text>
</svg>`;
}

/* ---------------- MCP Tool Definitions ---------------- */

const MAX_STYLE_NUM = String(DESIGN_STYLES.length).padStart(2, "0");

const TOOLS = [
  {
    name: "list_design_styles",
    description: `List all ${DESIGN_STYLES.length} curated, self-contained HTML/CSS web design styles (01–${MAX_STYLE_NUM}) with ID, number, light/dark theme, color palette hex codes, typography, layout laws, and ideal use cases. Filter by keyword or theme. Every style is open source — no auth, no license, no fee.`,
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Optional keyword filter (e.g. 'brutalist', 'dark', 'retro', 'swiss', 'fintech', 'portfolio', 'mono').",
        },
        theme: {
          type: "string",
          enum: ["light", "dark", "all"],
          description: "Optional filter by 'light' or 'dark' theme (default: 'all').",
        },
        category: {
          type: "string",
          enum: [
            "all",
            "tactile",
            "saas",
            "editorial",
            "retro",
            "brutalist",
            "minimal",
            "industrial",
            "cultural",
          ],
          description:
            "Optional category filter ('tactile', 'saas', 'editorial', 'retro', 'brutalist', 'minimal', 'industrial', 'cultural', or 'all').",
        },
      },
    },
  },
  {
    name: "get_design_style",
    description: `Get the complete design system blueprint and self-contained reference HTML/CSS showcase (or Tailwind v4 @theme / shadcn/ui globals.css / CSS variables) for a specific style (01–${MAX_STYLE_NUM}). All ${DESIGN_STYLES.length} styles are open source — no auth, no fee.`,
    inputSchema: {
      type: "object",
      properties: {
        style: {
          type: "string",
          description: `Style identifier: number ('01'..'${MAX_STYLE_NUM}'), full slug ('01-swiss-international-typographic'), or keyword ('swiss', 'obsidian', 'win98', 'nes', 'blockframe').`,
        },
        include_html: {
          type: "boolean",
          description:
            "Include the full reference HTML showcase when format is 'html' (default: true). Set to false to receive only the design spec and CSS.",
        },
        format: {
          type: "string",
          enum: ["html", "css-vars", "tailwind", "shadcn"],
          description:
            "Output format: 'html' (default full spec + showcase), 'css-vars' (spec + :root variables), 'tailwind' (spec + Tailwind v4 @theme block + CSS), or 'shadcn' (spec + shadcn/ui globals.css tokens + CSS).",
        },
      },
      required: ["style"],
    },
  },
  {
    name: "preview_design_style",
    description: `Get a small SVG schematic preview and key facts (palette, theme, motif, tagline) for a design style so you can decide whether to use it BEFORE fetching the full blueprint. All styles are open source.`,
    inputSchema: {
      type: "object",
      properties: {
        style: {
          type: "string",
          description: `Style identifier: number ('01'..'${MAX_STYLE_NUM}'), full slug ('01-swiss-international-typographic'), or keyword.`,
        },
      },
      required: ["style"],
    },
  },
  {
    name: "recommend_design_style",
    description:
      "Recommend the top 3 web design styles for a given project, product, or portfolio description, with rationale and ready-to-use CSS tokens.",
    inputSchema: {
      type: "object",
      properties: {
        project_description: {
          type: "string",
          description:
            "Description of what the user is building (e.g. 'AI developer CLI tool', 'senior business analyst portfolio with KPI metrics', 'boutique coffee roaster', 'fintech launch page').",
        },
        theme: {
          type: "string",
          enum: ["light", "dark", "any"],
          description: "Preferred color mode ('light', 'dark', or 'any').",
        },
      },
      required: ["project_description"],
    },
  },
];

/* ---------------- MCP JSON-RPC Dispatcher ---------------- */

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method: string;
  params?: Record<string, any>;
}

function handleRpcMessage(
  msg: JsonRpcRequest,
  origin: string
): Record<string, any> | null {
  const { id, method, params = {} } = msg;

  // Notifications have no id and expect no JSON-RPC response body
  if (id === undefined && method.startsWith("notifications/")) {
    return null;
  }

  try {
    switch (method) {
      case "initialize": {
        const clientProto = params?.protocolVersion;
        const protocolVersion = SUPPORTED_PROTOCOLS.includes(clientProto)
          ? clientProto
          : SUPPORTED_PROTOCOLS[0];
        return {
          jsonrpc: "2.0",
          id: id ?? null,
          result: {
            protocolVersion,
            capabilities: {
              tools: { listChanged: false },
              resources: { subscribe: false, listChanged: false },
              prompts: { listChanged: false },
            },
            serverInfo: SERVER_INFO,
            instructions: `Use list_design_styles to browse all ${DESIGN_STYLES.length} curated web design systems (01–${MAX_STYLE_NUM}), preview_design_style to get a small SVG thumbnail of a style, recommend_design_style to match a project brief, and get_design_style to fetch the blueprint and reference HTML/CSS/Tailwind tokens. All styles are open source (MIT) — no auth, no license, no fee.`,
          },
        };
      }

      case "ping":
        return { jsonrpc: "2.0", id: id ?? null, result: {} };

      case "tools/list":
        return { jsonrpc: "2.0", id: id ?? null, result: { tools: TOOLS } };

      case "tools/call": {
        const toolName = params?.name;
        const args = params?.arguments || {};

        if (toolName === "list_design_styles") {
          const q = (args.query || "").trim().toLowerCase();
          const theme = args.theme && args.theme !== "all" ? args.theme : null;
          const category =
            args.category && args.category !== "all"
              ? (String(args.category).toLowerCase() as StyleCategory)
              : null;

          const filtered = DESIGN_STYLES.filter((s) => {
            if (theme && s.theme !== theme) return false;
            if (category && !getStyleCategories(s).includes(category)) return false;
            if (!q) return true;
            const hay = [
              s.id,
              s.number,
              s.name,
              s.description,
              ...s.bestFor,
              ...s.keywords,
              ...getStyleCategories(s),
            ]
              .join(" ")
              .toLowerCase();
            return q.split(/\s+/).every((tok: string) => hay.includes(tok));
          });

          const summary = filtered.map((s) => ({
            id: s.id,
            number: s.number,
            name: s.name,
            theme: s.theme,
            categories: getStyleCategories(s),
            description: s.description,
            palette: s.palette.map((p) => `${p.name} (${p.hex})`),
            typography: s.typography,
            best_for: s.bestFor,
            preview_url: `${origin}/styles/${s.id}`,
          }));

          return {
            jsonrpc: "2.0",
            id: id ?? null,
            result: {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(
                    {
                      count: summary.length,
                      total_available: DESIGN_STYLES.length,
                      styles: summary,
                    },
                    null,
                    2
                  ),
                },
              ],
            },
          };
        }

        if (toolName === "get_design_style") {
          const query = String(args.style || "");
          const includeHtml = args.include_html !== false;
          const rawFmt = String(args.format || "html").toLowerCase();
          const format: ExportFormat =
            rawFmt === "css-vars" || rawFmt === "tailwind" || rawFmt === "shadcn"
              ? rawFmt
              : "html";
          const style = findStyle(query);

          if (!style) {
            const valid = DESIGN_STYLES.map((s) => `${s.number} (${s.id})`).join(", ");
            return {
              jsonrpc: "2.0",
              id: id ?? null,
              result: {
                isError: true,
                content: [
                  {
                    type: "text",
                    text: `Design style "${query}" not found. Available styles: ${valid}`,
                  },
                ],
              },
            };
          }

          return {
            jsonrpc: "2.0",
            id: id ?? null,
            result: {
              content: [
                {
                  type: "text",
                  text: formatStyleBlueprint(style, includeHtml, format),
                },
              ],
            },
          };
        }

        if (toolName === "preview_design_style") {
          const query = String(args.style || "");
          const style = findStyle(query);
          if (!style) {
            const valid = DESIGN_STYLES.map((s) => `${s.number} (${s.id})`).join(", ");
            return {
              jsonrpc: "2.0",
              id: id ?? null,
              result: {
                isError: true,
                content: [
                  {
                    type: "text",
                    text: `Design style "${query}" not found. Available styles: ${valid}`,
                  },
                ],
              },
            };
          }
          const svg = stylePreviewSvg(style);
          return {
            jsonrpc: "2.0",
            id: id ?? null,
            result: {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(
                    {
                      id: style.id,
                      number: style.number,
                      name: style.name,
                      theme: style.theme,
                      tagline: style.tagline || "",
                      motif: style.motif || "",
                      description: style.description,
                      palette: style.palette.map((p) => ({ name: p.name, hex: p.hex, role: p.role })),
                      preview_svg: svg,
                      preview_url: `${origin}/styles/${style.id}`,
                    },
                    null,
                    2
                  ),
                },
              ],
            },
          };
        }

        if (toolName === "recommend_design_style") {
          const desc = String(args.project_description || "").toLowerCase();
          const prefTheme = args.theme && args.theme !== "any" ? args.theme : null;
          const tokens = desc.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);

          const scored = DESIGN_STYLES.filter((s) => !prefTheme || s.theme === prefTheme).map(
            (s) => {
              let score = 0;
              const matched: string[] = [];
              const hay = [
                s.name,
                s.description,
                ...s.bestFor,
                ...s.keywords,
                ...s.layoutRules,
              ]
                .join(" ")
                .toLowerCase();

              for (const tok of tokens) {
                if (s.keywords.some((k) => k.includes(tok))) {
                  score += 4;
                  matched.push(tok);
                } else if (s.bestFor.some((b) => b.toLowerCase().includes(tok))) {
                  score += 3;
                  matched.push(tok);
                } else if (hay.includes(tok)) {
                  score += 1;
                  matched.push(tok);
                }
              }
              return { style: s, score, matched: [...new Set(matched)] };
            }
          );

          scored.sort((a, b) => b.score - a.score || a.style.number.localeCompare(b.style.number));
          const top = scored.slice(0, 3);

          const text = top
            .map(({ style: s, matched }, i) => {
              return (
                `### #${i + 1}: Style ${s.number} — ${s.name} (\`${s.id}\`) [OPEN SOURCE]\n` +
                `- **Theme**: ${s.theme} | **Best for**: ${s.bestFor.join(", ")}\n` +
                `- **Why it fits**: ${s.description}${matched.length ? ` (matched: ${matched.join(", ")})` : ""}\n` +
                `- **Palette**: ${s.palette.map((p) => `${p.name} \`${p.hex}\``).join(" · ")}\n` +
                `- **Typography**: ${s.typography}\n` +
                `- **Fetch full HTML template**: Call \`get_design_style\` with \`{ "style": "${s.id}" }\``
              );
            })
            .join("\n\n");

          return {
            jsonrpc: "2.0",
            id: id ?? null,
            result: {
              content: [
                {
                  type: "text",
                  text: `# Recommended Design Styles for: "${args.project_description}"\n\n${text}`,
                },
              ],
            },
          };
        }

        return {
          jsonrpc: "2.0",
          id: id ?? null,
          error: { code: -32602, message: `Unknown tool: ${toolName}` },
        };
      }

      case "resources/list":
        return {
          jsonrpc: "2.0",
          id: id ?? null,
          result: {
            resources: DESIGN_STYLES.map((s) => ({
              uri: `design://styles/${s.id}`,
              name: `${s.number} ${s.name}`,
              description: `${s.description} (${s.theme} theme, self-contained HTML/CSS showcase)`,
              mimeType: "text/html",
            })),
          },
        };

      case "resources/read": {
        const uri = String(params?.uri || "");
        const slug = uri.replace(/^design:\/\/styles\//, "");
        const style = findStyle(slug);
        if (!style) {
          return {
            jsonrpc: "2.0",
            id: id ?? null,
            error: { code: -32602, message: `Resource not found: ${uri}` },
          };
        }
        return {
          jsonrpc: "2.0",
          id: id ?? null,
          result: {
            contents: [
              {
                uri: `design://styles/${style.id}`,
                mimeType: "text/html",
                text: style.html,
              },
            ],
          },
        };
      }

      case "prompts/list":
        return {
          jsonrpc: "2.0",
          id: id ?? null,
          result: {
            prompts: [
              {
                name: "apply_design_style",
                description: `Rebuild or restyle a webpage/component using one of the ${DESIGN_STYLES.length} curated web design styles (01–${MAX_STYLE_NUM}).`,
                arguments: [
                  {
                    name: "style",
                    description: `Style number ('01'..'${MAX_STYLE_NUM}') or slug (e.g. '01-swiss-international-typographic').`,
                    required: true,
                  },
                  {
                    name: "target",
                    description: "What to build or restyle (e.g. 'my portfolio in index.html').",
                    required: false,
                  },
                ],
              },
            ],
          },
        };

      case "prompts/get": {
        const styleArg = String(params?.arguments?.style || "01");
        const targetArg = String(params?.arguments?.target || "the current project");
        const style = findStyle(styleArg) || DESIGN_STYLES[0];
        return {
          jsonrpc: "2.0",
          id: id ?? null,
          result: {
            description: `Apply Style ${style.number} (${style.name}) to ${targetArg}`,
            messages: [
              {
                role: "user",
                content: {
                  type: "text",
                  text: `Rebuild/restyle ${targetArg} using **Style ${style.number}: ${style.name}**.\n\nFollow this design blueprint and reference HTML showcase strictly while preserving all real content and sections:\n\n${formatStyleBlueprint(style, true, "html")}`,
                },
              },
            ],
          },
        };
      }

      default:
        return {
          jsonrpc: "2.0",
          id: id ?? null,
          error: { code: -32601, message: `Method not found: ${method}` },
        };
    }
  } catch (err: any) {
    return {
      jsonrpc: "2.0",
      id: id ?? null,
      error: { code: -32603, message: err?.message || "Internal error" },
    };
  }
}

/* ---------------- Landing Page HTML (BlockFrame Neobrutalist Sync) ---------------- */

function renderLandingPage(origin: string): string {
  const totalCount = DESIGN_STYLES.length;
  const lightCount = DESIGN_STYLES.filter((s) => s.theme === "light").length;
  const darkCount = DESIGN_STYLES.filter((s) => s.theme === "dark").length;

  const accentCycle = ["--yellow", "--pink", "--blue", "--green", "--cream"];
  const cards = DESIGN_STYLES.map((s, idx) => {
    const accent = accentCycle[idx % accentCycle.length];
    const swatches = s.palette
      .slice(0, 4)
      .map((p) => {
        const bg = p.hex.startsWith("#") ? p.hex.split(/\s+/)[0] : "#1A1A1C";
        return `<span class="sw" style="background:${bg}" title="${p.name}: ${p.hex}"><span class="sw-hex">${p.hex.split(/\s+/)[0]}</span></span>`;
      })
      .join("");
    const tags = s.bestFor
      .slice(0, 3)
      .map((b) => `<span class="skill-tag">${b}</span>`)
      .join("");
    const preview = stylePreviewSvg(s);

    const titleHtml = `<a href="/styles/${s.id}" target="_blank" rel="noopener">${s.name}</a>`;

    const actionBtn = `<a class="btn btn--sm" href="/styles/${s.id}" target="_blank" rel="noopener">Live Showcase ↗</a>`;

    const badgesHtml = `<span class="style-badges"><span class="style-mode">MIT</span><span class="style-mode">${s.theme.toUpperCase()}</span></span>`;

    return `<article class="style-card" data-theme="${s.theme}" data-search="${[s.number, s.name, s.id, s.description, ...s.bestFor, ...s.keywords].join(" ").toLowerCase()}">
      <div class="style-bar" style="background:var(${accent})">
        <span class="style-num">STYLE ${s.number}</span>
        ${badgesHtml}
      </div>
      <a class="style-thumb" href="/styles/${s.id}" target="_blank" rel="noopener" aria-label="Open preview of ${s.name}">${preview}</a>
      <div class="style-body">
        <h3>${titleHtml}</h3>
        <p class="style-desc">${s.description}</p>
        <div class="swatches" aria-label="Color palette">${swatches}</div>
        <div class="skill-tags">${tags}</div>
      </div>
      <div class="style-foot">
        <button type="button" class="btn btn--sm btn--white" data-copy="${s.id}" title="Copy style ID">ID: ${s.number} ⎘</button>
        ${actionBtn}
      </div>
    </article>`;
  }).join("\n");

  const openCodeJson = `{
  "mcp": {
    "servers": {
      "web-design-styles": {
        "type": "remote",
        "url": "${origin}/mcp",
        "oauth": false
      }
    }
  }
}`;

  const cursorJson = `{
  "mcpServers": {
    "web-design-styles": {
      "url": "${origin}/mcp"
    }
  }
}`;

  const claudeCmd = `claude mcp add --transport http web-design-styles ${origin}/mcp`;


  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Web Design Styles MCP · ${totalCount} Curated HTML/CSS Design Systems — Anil Goud Gunda</title>
<meta name="description" content="Stateless Cloudflare Worker MCP server by Anil Goud Gunda serving ${totalCount} curated, MIT-licensed HTML/CSS web design systems, color palettes, and layout laws to AI coding agents. Zero external dependencies.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
<style>
:root {
  --black: #000000;
  --white: #ffffff;
  --offwhite: #fffdf5;
  --pink: #fe90e8;
  --blue: #c0f7fe;
  --green: #99e885;
  --yellow: #f7cb46;
  --cream: #ffdc8b;
  --disp: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --mono: "Space Grotesk", ui-monospace, SFMono-Regular, Menlo, monospace;
  --shell-max: 1360px;
  --shell-pad: clamp(20px, 4.5vw, 56px);
  --border-lg: 4px solid var(--black);
  --border-sm: 3px solid var(--black);
  --shadow-lg: 8px 8px 0 var(--black);
  --shadow-md: 6px 6px 0 var(--black);
  --shadow-sm: 4px 4px 0 var(--black);
  --shadow-close: 12px 12px 0 var(--yellow);
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
}
*, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; border-radius: 0; }
html { background: var(--black); scroll-behavior: smooth; overflow-x: clip; }
body {
  background: var(--offwhite);
  color: var(--black);
  font-family: var(--disp);
  font-weight: 500;
  line-height: 1.6;
  overflow-x: clip;
  -webkit-font-smoothing: antialiased;
}
a { color: inherit; text-decoration: none; }
button, input { font: inherit; color: inherit; background: none; border: none; }

.shell {
  width: 100%;
  max-width: var(--shell-max);
  margin: 0 auto;
  padding: 0 var(--shell-pad);
  position: relative;
  z-index: 3;
}
.bf-frame {
  position: relative;
  width: 100%;
  padding: clamp(56px, 6.5vw, 92px) 0;
  border-bottom: var(--border-lg);
  overflow: hidden;
}
.bf-cream { background: var(--cream); }
.bf-green { background: var(--green); }
.bf-blue { background: var(--blue); }
.bf-pink { background: var(--pink); }
.bf-yellow { background: var(--yellow); }
.bf-offwhite { background: var(--offwhite); }
.bf-black { background: var(--black); color: var(--white); }

.dotgrid {
  position: absolute;
  inset: 0;
  opacity: 0.32;
  background-image: radial-gradient(circle, var(--black) 1.3px, transparent 1.3px);
  background-size: 24px 24px;
  pointer-events: none;
  z-index: 1;
}

.pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: var(--border-sm);
  background: var(--white);
  color: var(--black);
  box-shadow: var(--shadow-sm);
  padding: 6px 16px;
  border-radius: 9999px;
  font-family: var(--mono);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-size: 13px;
  line-height: 1.2;
  white-space: nowrap;
}
.pill--pink { background: var(--pink); }
.pill--blue { background: var(--blue); }
.pill--green { background: var(--green); }
.pill--yellow { background: var(--yellow); }
.pill--cream { background: var(--cream); }
.pill--invert {
  background: var(--black);
  color: var(--white);
  border-color: var(--white);
  box-shadow: 4px 4px 0 var(--white);
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  border: var(--border-sm);
  background: var(--yellow);
  color: var(--black);
  box-shadow: var(--shadow-sm);
  padding: 13px 22px;
  font-family: var(--disp);
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: -0.01em;
  font-size: 14px;
  white-space: nowrap;
  cursor: pointer;
  transition: transform 0.18s var(--ease-out), box-shadow 0.18s var(--ease-out), background-color 0.18s var(--ease-out);
}
.btn:hover { transform: translate(-2px, -2px); box-shadow: var(--shadow-md); }
.btn:active { transform: translate(2px, 2px); box-shadow: 2px 2px 0 var(--black); }
.btn--white { background: var(--white); }
.btn--pink { background: var(--pink); }
.btn--green { background: var(--green); }
.btn--blue { background: var(--blue); }
.btn--sm {
  padding: 9px 15px;
  font-size: 12px;
  font-family: var(--mono);
  font-weight: 700;
  letter-spacing: 0.06em;
}

.stat-deco-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid var(--black);
  background: var(--pink);
  display: inline-block;
  flex-shrink: 0;
}
.listnum {
  display: inline-grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border: var(--border-sm);
  background: var(--yellow);
  box-shadow: 3px 3px 0 var(--black);
  font-family: var(--mono);
  font-weight: 700;
  font-size: 13px;
}

/* === TOP NAVIGATION === */
.topnav {
  position: sticky;
  top: 0;
  z-index: 60;
  background: var(--offwhite);
  border-bottom: var(--border-lg);
  padding: 14px 0;
}
.topnav-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.brand { display: inline-flex; align-items: center; gap: 12px; }
.brand-seal {
  width: 44px;
  height: 44px;
  border: var(--border-sm);
  background: var(--yellow);
  box-shadow: var(--shadow-sm);
  display: grid;
  place-items: center;
  font-family: var(--disp);
  font-weight: 900;
  font-size: 18px;
  letter-spacing: -0.03em;
}
.brand-meta { display: flex; flex-direction: column; white-space: nowrap; }
.brand-name {
  font-family: var(--disp);
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: -0.02em;
  font-size: 16px;
  line-height: 1.1;
}
.brand-role {
  font-family: var(--mono);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-size: 11px;
  color: #333;
}
.nav-links { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.nav-link {
  border: 2px solid var(--black);
  background: var(--white);
  box-shadow: 3px 3px 0 var(--black);
  padding: 6px 11px;
  font-family: var(--mono);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  font-size: 11px;
  white-space: nowrap;
  transition: transform 0.15s var(--ease-out), background-color 0.15s var(--ease-out);
}
.nav-link:hover { background: var(--pink); transform: translate(-1px, -1px); }
.nav-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }

/* === SECTION HEADER === */
.sec-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 18px;
  margin-bottom: clamp(28px, 4vw, 44px);
}
.sec-head h2 {
  font-family: var(--disp);
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: -0.03em;
  font-size: clamp(28px, 4vw, 50px);
  line-height: 0.96;
}
.sec-head .sp {
  flex: 1;
  min-width: 40px;
  height: 4px;
  background: var(--black);
}
.frame-counter {
  border: var(--border-sm);
  background: var(--white);
  color: var(--black);
  box-shadow: var(--shadow-sm);
  padding: 8px 14px;
  font-family: var(--mono);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  font-size: 13px;
}

/* === HERO === */
.hero-grid {
  display: grid;
  grid-template-columns: 1.12fr 0.88fr;
  gap: clamp(28px, 4vw, 52px);
  align-items: center;
}
.hero-eyebrow-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 20px;
}
.hero-title {
  font-family: var(--disp);
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: -0.035em;
  line-height: 0.94;
  font-size: clamp(38px, 4.8vw, 68px);
  margin-bottom: 20px;
}
.hero-title .line-mask { display: block; padding-bottom: 4px; }
.hero-title .hl-box {
  display: inline-block;
  background: var(--pink);
  border: var(--border-lg);
  box-shadow: var(--shadow-lg);
  padding: 2px 14px;
  margin-top: 6px;
  transform: rotate(-1.5deg);
}
.hero-sub {
  font-size: clamp(16px, 1.3vw, 18px);
  line-height: 1.6;
  max-width: 620px;
  margin-bottom: 24px;
}
.hero-cta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: center;
  margin-bottom: 26px;
}
.hero-checklist {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.chk-card {
  border: var(--border-sm);
  background: var(--white);
  box-shadow: var(--shadow-sm);
  padding: 12px 14px;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  cursor: pointer;
  text-align: left;
  transition: transform 0.15s var(--ease-out), background-color 0.15s var(--ease-out);
}
.chk-card:hover { transform: translate(-2px, -2px); }
.chk-card.done { background: var(--green); }
.chk-box {
  width: 22px;
  height: 22px;
  border: 2px solid var(--black);
  background: var(--white);
  display: grid;
  place-items: center;
  font-family: var(--mono);
  font-weight: 700;
  font-size: 13px;
  flex-shrink: 0;
}
.chk-text {
  font-family: var(--mono);
  font-weight: 600;
  font-size: 11px;
  line-height: 1.35;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.hero-stage { position: relative; padding: 16px 8px 22px; }
.hero-star {
  position: absolute;
  top: -20px;
  right: -12px;
  width: 80px;
  height: 80px;
  z-index: 5;
  filter: drop-shadow(4px 4px 0 var(--black));
  animation: star-wobble 6s ease-in-out infinite;
}
@keyframes star-wobble {
  0%, 100% { transform: rotate(0deg); }
  50% { transform: rotate(10deg); }
}
.reel-plate {
  position: relative;
  border: var(--border-lg);
  background: var(--white);
  box-shadow: var(--shadow-lg);
  transform: rotate(1.4deg);
  z-index: 3;
  transition: transform 0.25s var(--ease-out);
}
.reel-plate:hover { transform: rotate(0deg); }
.reel-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  border-bottom: var(--border-lg);
  background: var(--blue);
  font-family: var(--mono);
  font-weight: 700;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}
.reel-dots { display: flex; gap: 6px; }
.reel-viewport {
  position: relative;
  aspect-ratio: 16 / 10;
  width: 100%;
  background: var(--offwhite);
  overflow: hidden;
}
.reel-viewport iframe {
  width: 200%;
  height: 200%;
  border: 0;
  transform: scale(0.5);
  transform-origin: top left;
  pointer-events: none;
}
.reel-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 14px;
  border-top: var(--border-lg);
  background: var(--white);
}
.reel-scene-btns { display: flex; flex-wrap: wrap; gap: 6px; }
.scene-chip {
  border: 2px solid var(--black);
  background: var(--offwhite);
  box-shadow: 2px 2px 0 var(--black);
  padding: 5px 10px;
  font-family: var(--mono);
  font-weight: 700;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  cursor: pointer;
}
.scene-chip.active, .scene-chip:hover { background: var(--yellow); }
.hero-deco-badge {
  position: absolute;
  bottom: -14px;
  right: 16px;
  z-index: 4;
  border: var(--border-sm);
  background: var(--pink);
  box-shadow: var(--shadow-sm);
  padding: 8px 14px;
  transform: rotate(-2.2deg);
  font-family: var(--disp);
  font-weight: 900;
  font-size: 12px;
  text-transform: uppercase;
}

/* === STATS & CLI QUICKSTART === */
.oss-stats-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 26px;
}
.oss-stat {
  border: var(--border-sm);
  background: var(--offwhite);
  box-shadow: var(--shadow-sm);
  padding: 16px 18px;
  position: relative;
}
.oss-stat:nth-child(odd) { transform: rotate(-1.2deg); }
.oss-stat:nth-child(even) { transform: rotate(1.2deg); }
.oss-stat .n {
  font-family: var(--disp);
  font-weight: 900;
  font-size: 32px;
  line-height: 1;
}
.oss-stat .l {
  font-family: var(--mono);
  font-weight: 700;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin-top: 6px;
}

.oss-cli-box {
  border: var(--border-lg);
  background: var(--black);
  color: var(--yellow);
  box-shadow: var(--shadow-lg);
  padding: 14px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  font-family: var(--mono);
  font-weight: 700;
  font-size: 13px;
  margin-bottom: 26px;
}
.oss-cli-box code { word-break: break-all; }

.install-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 22px;
}
.install-card {
  border: var(--border-lg);
  background: var(--white);
  box-shadow: var(--shadow-lg);
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.install-head {
  padding: 12px 16px;
  border-bottom: var(--border-lg);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-family: var(--mono);
  font-weight: 700;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.install-body {
  padding: 16px;
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
}
.install-pre {
  background: var(--black);
  color: #EDEDEF;
  border: var(--border-sm);
  padding: 14px;
  font-family: var(--mono);
  font-size: 12px;
  line-height: 1.5;
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-word;
  flex: 1;
}

/* === PROTOCOL SURFACE === */
.proto-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 22px;
}
.proto-card {
  border: var(--border-lg);
  background: var(--white);
  box-shadow: var(--shadow-lg);
  padding: 22px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.proto-head {
  display: flex;
  align-items: center;
  gap: 12px;
}
.proto-head h3 {
  font-family: var(--mono);
  font-weight: 700;
  font-size: 18px;
}
.proto-card p { font-size: 14px; color: #222; }
.proto-code {
  background: var(--offwhite);
  border: 2px solid var(--black);
  padding: 8px 12px;
  font-family: var(--mono);
  font-size: 12px;
  font-weight: 600;
}

/* === OPEN SOURCE SECTION === */
.tier-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px;
  margin-bottom: 26px;
}
.tier-card {
  border: var(--border-lg);
  background: var(--white);
  box-shadow: var(--shadow-lg);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.tier-card h3 {
  font-family: var(--disp);
  font-weight: 900;
  font-size: 26px;
  text-transform: uppercase;
  letter-spacing: -0.02em;
}
.tier-list {
  list-style: none;
  display: grid;
  gap: 8px;
  font-size: 14px;
}
.tier-list li::before {
  content: "✓ ";
  font-family: var(--mono);
  font-weight: 700;
}

/* === STYLES CATALOG === */
.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  margin-bottom: 26px;
  padding: 14px 18px;
  border: var(--border-lg);
  background: var(--white);
  box-shadow: var(--shadow-sm);
}
.filter-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.search-input {
  border: var(--border-sm);
  background: var(--offwhite);
  box-shadow: 3px 3px 0 var(--black);
  padding: 8px 14px;
  font-family: var(--mono);
  font-size: 13px;
  font-weight: 600;
  min-width: 260px;
}
.search-input:focus { outline: none; background: var(--yellow); }

.styles-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 24px;
}
.style-card {
  border: var(--border-lg);
  background: var(--white);
  box-shadow: var(--shadow-lg);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  transition: transform 0.18s var(--ease-out), box-shadow 0.18s var(--ease-out);
}
.style-card:hover {
  transform: translate(-3px, -3px);
  box-shadow: 11px 11px 0 var(--black);
}
.style-bar {
  padding: 10px 16px;
  border-bottom: var(--border-lg);
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-family: var(--mono);
  font-weight: 700;
  font-size: 12px;
  letter-spacing: 0.08em;
}
.style-thumb {
  display: block;
  border-bottom: var(--border-sm);
  background: var(--offwhite);
}
.style-thumb svg {
  display: block;
  width: 100%;
  height: auto;
}
.style-thumb:hover svg {
  transform: scale(1.02);
  transition: transform 0.2s var(--ease-out);
}
.style-badges {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}
.style-mode {
  border: 2px solid var(--black);
  background: var(--white);
  padding: 1px 8px;
  font-size: 10px;
}
.style-body {
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
}
.style-body h3 {
  font-family: var(--disp);
  font-weight: 900;
  font-size: 22px;
  text-transform: uppercase;
  letter-spacing: -0.02em;
  line-height: 1.08;
}
.style-body h3 a:hover { text-decoration: underline; }
.style-desc { font-size: 14px; color: #222; line-height: 1.5; flex: 1; }
.swatches {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  height: 34px;
  border: var(--border-sm);
  box-shadow: 3px 3px 0 var(--black);
}
.sw {
  display: flex;
  align-items: flex-end;
  justify-content: flex-start;
  padding: 2px 4px;
  border-right: 2px solid var(--black);
  overflow: hidden;
}
.sw:last-child { border-right: 0; }
.sw-hex {
  background: rgba(255,255,255,0.88);
  color: #000;
  font-family: var(--mono);
  font-weight: 700;
  font-size: 9px;
  padding: 0 3px;
}
.skill-tags { display: flex; flex-wrap: wrap; gap: 6px; }
.skill-tag {
  border: 2px solid var(--black);
  background: var(--offwhite);
  padding: 2px 8px;
  font-family: var(--mono);
  font-weight: 600;
  font-size: 11px;
  text-transform: uppercase;
}
.style-foot {
  padding: 12px 16px;
  border-top: var(--border-sm);
  background: var(--offwhite);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

/* === CLOSING PLATE & FOOTER === */
.close-plate {
  position: relative;
  border: 4px solid var(--white);
  background: var(--black);
  box-shadow: var(--shadow-close);
  padding: clamp(28px, 4vw, 48px);
}
.close-title {
  font-family: var(--disp);
  font-weight: 900;
  font-size: clamp(28px, 4vw, 52px);
  text-transform: uppercase;
  letter-spacing: -0.03em;
  line-height: 0.98;
  margin: 14px 0 12px;
}
.close-sub {
  font-size: 16px;
  color: #ddd;
  max-width: 680px;
  margin-bottom: 22px;
}
.site-foot {
  background: var(--black);
  color: var(--white);
  border-top: 4px solid var(--white);
  padding: 22px 0;
  font-family: var(--mono);
  font-weight: 700;
  font-size: 12px;
  letter-spacing: 0.08em;
}
.site-foot-inner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

@media (max-width: 980px) {
  .hero-grid, .install-grid, .proto-grid, .tier-grid { grid-template-columns: 1fr; }
  .oss-stats-row { grid-template-columns: repeat(2, 1fr); }
  .hero-checklist { grid-template-columns: 1fr; }
}
</style>
</head>
<body>

<header class="topnav" aria-label="Primary Navigation">
  <div class="shell topnav-inner">
    <a href="https://anil-gunda-portfolio.pages.dev" class="brand">
      <span class="brand-seal">AG</span>
      <span class="brand-meta">
        <span class="brand-name">Anil Goud Gunda</span>
        <span class="brand-role">OPEN SOURCE · MIT · WEB DESIGN STYLES MCP</span>
      </span>
    </a>

    <nav class="nav-links" aria-label="Section Links">
      <a href="#quickstart" class="nav-link">01 Quickstart</a>
      <a href="#protocol" class="nav-link">02 Protocol Surface</a>
      <a href="#catalog" class="nav-link">03 ${totalCount} Styles Catalog</a>
      <a href="#open-source" class="nav-link">04 Open Source</a>
    </nav>

    <div class="nav-actions">
      <a href="/styles" target="_blank" rel="noopener" class="btn btn--sm btn--white">JSON Catalog ↗</a>
      <a href="https://anil-gunda-portfolio.pages.dev" class="btn btn--sm">← Main Portfolio ↗</a>
    </div>
  </div>
</header>

<main>
  <!-- FRAME 01 · HERO (CREAM GROUND) -->
  <section class="bf-frame bf-cream hero-frame" id="hero">
    <div class="dotgrid"></div>
    <div class="shell">
      <div class="hero-grid">
        <div class="hero-copy">
          <div class="hero-eyebrow-row">
            <span class="pill pill--yellow">CLOUDFLARE EDGE WORKER · MCP</span>
            <span class="pill pill--pink">${totalCount} OPEN-SOURCE · MIT LICENSED</span>
            <span class="pill pill--green">HTML · CSS VARS · TAILWIND V4</span>
          </div>

          <h1 class="hero-title">
            <span class="line-mask">${totalCount} CURATED</span>
            <span class="line-mask">WEB DESIGN</span>
            <span class="line-mask"><span class="hl-box">STYLES ON MCP.</span></span>
          </h1>

          <p class="hero-sub">
            Built by <strong>Anil Goud Gunda</strong> — a stateless Model Context Protocol server on Cloudflare Workers
            that gives <strong>OpenCode</strong>, <strong>Claude Code</strong>, and <strong>Cursor</strong> instant access
            to ${totalCount} complete HTML/CSS design blueprints, color palettes, and layout laws — all open source, no auth, no license, no fee.
          </p>

          <div class="hero-cta-row">
            <a href="#catalog" class="btn">Explore ${totalCount} Styles ↓</a>
            <button type="button" class="btn btn--pink" data-copy="${origin}/mcp">Copy MCP URL ⎘</button>
            <a href="#open-source" class="btn btn--white">Open Source ↗</a>
          </div>

          <div class="hero-checklist" role="group" aria-label="MCP Workflow Checklist">
            <button type="button" class="chk-card done" data-chk>
              <span class="chk-box">✓</span>
              <span class="chk-text">1. Connect remote /mcp URL to agent</span>
            </button>
            <button type="button" class="chk-card done" data-chk>
              <span class="chk-box">✓</span>
              <span class="chk-text">2. Query recommend_design_style</span>
            </button>
            <button type="button" class="chk-card done" data-chk>
              <span class="chk-box">✓</span>
              <span class="chk-text">3. Pull HTML or Tailwind @theme &amp; ship!</span>
            </button>
          </div>
        </div>

        <div class="hero-stage">
          <svg class="hero-star" viewBox="0 0 100 100" aria-hidden="true">
            <polygon points="50,3 61,35 97,35 68,57 79,91 50,70 21,91 32,57 3,35 39,35" fill="#FE90E8" stroke="#000000" stroke-width="4"/>
          </svg>

          <div class="reel-plate">
            <div class="reel-bar">
              <span id="stage-label">LIVE PREVIEW · STYLE 01 SWISS</span>
              <span class="reel-dots">
                <span class="stat-deco-dot" style="background:var(--pink)"></span>
                <span class="stat-deco-dot" style="background:var(--yellow)"></span>
                <span class="stat-deco-dot" style="background:var(--green)"></span>
              </span>
            </div>
            <div class="reel-viewport">
              <iframe id="stage-iframe" src="/styles/01-swiss-international-typographic" title="Live Style Preview"></iframe>
            </div>
            <div class="reel-controls">
              <div class="reel-scene-btns">
                <button type="button" class="scene-chip active" data-preview="/styles/01-swiss-international-typographic" data-label="LIVE PREVIEW · STYLE 01 SWISS">01 Swiss</button>
                <button type="button" class="scene-chip" data-preview="/styles/04-tactile-hardware-receipt" data-label="LIVE PREVIEW · STYLE 04 RECEIPT">04 Receipt</button>
                <button type="button" class="scene-chip" data-preview="/styles/07-editorial-ink-print" data-label="LIVE PREVIEW · STYLE 07 EDITORIAL">07 Editorial</button>
                <button type="button" class="scene-chip" data-preview="/styles/11-dark-developer-obsidian" data-label="LIVE PREVIEW · STYLE 11 OBSIDIAN">11 Obsidian</button>
                <button type="button" class="scene-chip" data-preview="/styles/16-blockframe-neobrutalist" data-label="LIVE PREVIEW · STYLE 16 BLOCKFRAME">16 BlockFrame</button>
              </div>
              <a id="stage-open" href="/styles/01-swiss-international-typographic" target="_blank" rel="noopener" class="scene-chip" style="background:var(--yellow)">Open Full ↗</a>
            </div>
          </div>

          <div class="hero-deco-badge">${totalCount} TEMPLATES · STREAMABLE HTTP MCP</div>
        </div>
      </div>
    </div>
  </section>

  <!-- FRAME 02 · QUICKSTART (GREEN GROUND) -->
  <section class="bf-frame bf-green" id="quickstart">
    <div class="shell">
      <div class="sec-head">
        <span class="pill pill--yellow">01 · QUICKSTART</span>
        <h2>Connect Your Coding Agent in 10 Seconds</h2>
        <span class="sp"></span>
        <span class="frame-counter">01 / 05</span>
      </div>

      <div class="oss-stats-row">
        <div class="oss-stat">
          <span class="stat-deco-dot" style="background:var(--pink);float:right"></span>
          <div class="n">${totalCount} STYLES</div>
          <div class="l">MIT-licensed, open source</div>
        </div>
        <div class="oss-stat">
          <span class="stat-deco-dot" style="background:var(--yellow);float:right"></span>
          <div class="n">4 TOOLS</div>
          <div class="l">List, Preview, Recommend &amp; Blueprint</div>
        </div>
        <div class="oss-stat">
          <span class="stat-deco-dot" style="background:var(--green);float:right"></span>
          <div class="n">${totalCount} URIS</div>
          <div class="l">Direct design:// Resources</div>
        </div>
        <div class="oss-stat">
          <span class="stat-deco-dot" style="background:var(--blue);float:right"></span>
          <div class="n">3 FORMATS</div>
          <div class="l">HTML · CSS Vars · Tailwind v4</div>
        </div>
      </div>

      <div class="oss-cli-box">
        <code>$ ${claudeCmd}</code>
        <button type="button" class="btn btn--sm" data-copy="${claudeCmd}">Copy CLI Command ⎘</button>
      </div>

      <div class="install-grid">
        <div class="install-card">
          <div class="install-head" style="background:var(--yellow)">
            <span>01 · OPENCODE (OPENCODE.JSONC)</span>
            <button type="button" class="scene-chip" data-copy='${openCodeJson.replace(/'/g, "&#39;")}'>Copy JSON ⎘</button>
          </div>
          <div class="install-body">
            <pre class="install-pre">${openCodeJson}</pre>
          </div>
        </div>

        <div class="install-card">
          <div class="install-head" style="background:var(--pink)">
            <span>02 · CLAUDE CODE CLI</span>
            <button type="button" class="scene-chip" data-copy="${claudeCmd}">Copy CLI ⎘</button>
          </div>
          <div class="install-body">
            <pre class="install-pre">${claudeCmd}

# Or query directly via Streamable HTTP:
POST ${origin}/mcp</pre>
          </div>
        </div>

        <div class="install-card">
          <div class="install-head" style="background:var(--blue)">
            <span>03 · CURSOR / WINDSURF (MCP.JSON)</span>
            <button type="button" class="scene-chip" data-copy='${cursorJson.replace(/'/g, "&#39;")}'>Copy JSON ⎘</button>
          </div>
          <div class="install-body">
            <pre class="install-pre">${cursorJson}</pre>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- FRAME 03 · PROTOCOL SURFACE (BLUE GROUND) -->
  <section class="bf-frame bf-blue" id="protocol">
    <div class="dotgrid"></div>
    <div class="shell">
      <div class="sec-head">
        <span class="pill pill--yellow">02 · PROTOCOL SURFACE</span>
        <h2>4 Tools · ${totalCount} Resources · 1 Prompt</h2>
        <span class="sp"></span>
        <span class="frame-counter">02 / 05</span>
      </div>

      <div class="proto-grid">
        <div class="proto-card">
          <div class="proto-head">
            <span class="listnum">01</span>
            <h3>list_design_styles</h3>
          </div>
          <p>Browse all ${totalCount} styles with hex palettes, typography stacks, structural laws, best-for tags, and live preview URLs. Filter by keyword or light/dark theme.</p>
          <div class="proto-code">{ "query": "portfolio", "theme": "light" }</div>
        </div>

        <div class="proto-card">
          <div class="proto-head">
            <span class="listnum" style="background:var(--pink)">02</span>
            <h3>preview_design_style</h3>
          </div>
          <p>Get a compact SVG thumbnail and key facts — palette, theme, motif, tagline — for any style so an agent can decide which one to use before fetching the full blueprint.</p>
          <div class="proto-code">{ "style": "11-dark-developer-obsidian" }</div>
        </div>

        <div class="proto-card">
          <div class="proto-head">
            <span class="listnum" style="background:var(--green)">03</span>
            <h3>get_design_style</h3>
          </div>
          <p>Fetch the design system blueprint for any style (01–${MAX_STYLE_NUM}) as full HTML, <code>:root</code> CSS variables, or Tailwind v4 <code>@theme</code>.</p>
          <div class="proto-code">{ "style": "11-dark-developer-obsidian", "format": "tailwind" }</div>
        </div>

        <div class="proto-card">
          <div class="proto-head">
            <span class="listnum" style="background:var(--green)">04</span>
            <h3>recommend_design_style</h3>
          </div>
          <p>Describe what you are building and receive the top 3 matching styles ranked with rationale, palette tokens, and follow-up tool calls.</p>
          <div class="proto-code">{ "project_description": "developer CLI tool with terminal aesthetic" }</div>
        </div>

        <div class="proto-card">
          <div class="proto-head">
            <span class="listnum" style="background:var(--blue)">05</span>
            <h3>design://styles/{id} + apply_design_style</h3>
          </div>
          <p>Every showcase is exposed as a <code>text/html</code> MCP Resource (<code>design://styles/01-...</code> to <code>${MAX_STYLE_NUM}-...</code>) plus the <code>apply_design_style</code> prompt.</p>
          <div class="proto-code">URI: design://styles/01-swiss-international-typographic</div>
        </div>
      </div>
    </div>
  </section>

  <!-- FRAME 04 · STYLES CATALOG (OFF-WHITE GROUND) -->
  <section class="bf-frame bf-offwhite" id="catalog">
    <div class="shell">
      <div class="sec-head">
        <span class="pill pill--pink">03 · DESIGN CATALOG</span>
        <h2>${totalCount} Self-Contained Design Systems</h2>
        <span class="sp"></span>
        <span class="frame-counter">03 / 05</span>
      </div>

      <div class="filter-bar">
        <div class="filter-chips">
          <button type="button" class="scene-chip active" data-theme-filter="all">All Styles (${totalCount})</button>
          <button type="button" class="scene-chip" data-theme-filter="light">Light Theme (${lightCount})</button>
          <button type="button" class="scene-chip" data-theme-filter="dark">Dark Theme (${darkCount})</button>
        </div>
        <input type="search" id="style-search" class="search-input" placeholder="Filter by keyword (swiss, retro, dark, fintech...)" aria-label="Filter design styles">
      </div>

      <div class="styles-grid" id="styles-grid">
        ${cards}
      </div>
    </div>
  </section>

  <!-- FRAME 05 · OPEN SOURCE / MIT LICENSE (YELLOW GROUND) -->
  <section class="bf-frame bf-yellow" id="open-source">
    <div class="shell">
      <div class="sec-head">
        <span class="pill pill--pink">04 · OPEN SOURCE</span>
        <h2>Everything MIT Licensed. No Vault. No Locks.</h2>
        <span class="sp"></span>
        <span class="frame-counter">04 / 05</span>
      </div>

      <div class="tier-grid">
        <div class="tier-card">
          <span class="pill pill--green" style="width:max-content">100% OPEN SOURCE · $0</span>
          <h3>All ${totalCount} Styles (01–${MAX_STYLE_NUM})</h3>
          <ul class="tier-list">
            <li>All ${totalCount} full HTML/CSS showcases, MIT-licensed &amp; zero auth</li>
            <li>Live interactive browser previews at <code>/styles/01..${MAX_STYLE_NUM}</code></li>
            <li>Browse, preview &amp; AI-recommend across the entire catalog</li>
            <li>HTML, CSS Variables, and Tailwind v4 <code>@theme</code> exports</li>
          </ul>
        </div>

        <div class="tier-card" style="background:var(--cream)">
          <span class="pill pill--blue" style="width:max-content">MIT LICENSE · THE SAME</span>
          <h3>Built to Move Fast</h3>
          <ul class="tier-list">
            <li>Stateless Cloudflare Worker — no database, no auth, no license server</li>
            <li>Agent-ready over Streamable HTTP MCP (POST <code>/mcp</code>)</li>
            <li>Self-contained single-file showcases — no external dependencies</li>
            <li>All styles open, all the time: copy, fork, ship</li>
          </ul>
        </div>
      </div>
    </div>
  </section>

  <!-- FRAME 06 · CLOSING DISPATCH (BLACK GROUND) -->
  <section class="bf-frame bf-black" id="dispatch">
    <div class="shell">
      <div class="sec-head">
        <span class="pill pill--invert">05 · OPEN SOURCE DISPATCH</span>
        <h2 style="color:var(--white)">Built for Agentic Web Engineering</h2>
        <span class="sp" style="background:var(--white)"></span>
        <span class="frame-counter" style="background:var(--yellow)">05 / 05</span>
      </div>

      <div class="close-plate">
        <span class="pill pill--invert">STATELESS CLOUDFLARE WORKER · MIT LICENSE</span>
        <h3 class="close-title">PLUG ${totalCount} DESIGN SYSTEMS INTO YOUR AGENT TODAY.</h3>
        <p class="close-sub">
          Built by <strong>Anil Goud Gunda</strong> alongside <strong>OpsBoard for macOS</strong>.
          Zero external dependencies, zero databases, 100% self-contained HTML/CSS showcases — all ${totalCount} styles open source under the MIT license.
        </p>
        <div class="hero-cta-row" style="margin-bottom:0">
          <button type="button" class="btn" data-copy="${origin}/mcp">Copy ${origin}/mcp ⎘</button>
          <a href="https://github.com/Anigunda/web-design-styles-mcp" class="btn btn--pink">GitHub ↗</a>
          <a href="https://anil-gunda-portfolio.pages.dev" class="btn btn--white">Visit Main Portfolio ↗</a>
        </div>
      </div>
    </div>
  </section>
</main>

<footer class="site-foot">
  <div class="shell site-foot-inner">
    <span>WEB DESIGN STYLES MCP · BY ANIL GOUD GUNDA</span>
    <span>ENDPOINT: ${origin}/mcp · <a href="/styles" style="text-decoration:underline">JSON API</a> · <a href="/health" style="text-decoration:underline">HEALTH</a></span>
  </div>
</footer>

<script>
(function(){
  function burst(el){
    if(!el) return;
    var r = el.getBoundingClientRect(), cx = r.left + r.width/2, cy = r.top + r.height/2;
    var cols = ["#FE90E8","#C0F7FE","#99E885","#F7CB46","#FFDC8B"];
    for(var i=0;i<16;i++){
      var s = document.createElement("div");
      s.style.cssText = "position:fixed;width:11px;height:11px;border:2px solid #000;pointer-events:none;z-index:9999;left:"+cx+"px;top:"+cy+"px;background:"+cols[i%cols.length];
      document.body.appendChild(s);
      (function(sq, idx){
        var a = (Math.PI*2*idx)/16, d = 45 + Math.random()*75, st = performance.now();
        function tick(now){
          var p = Math.min((now-st)/480, 1), e = 1 - Math.pow(1-p, 3);
          sq.style.transform = "translate("+(Math.cos(a)*d*e)+"px,"+(Math.sin(a)*d*e + p*p*30)+"px) rotate("+(p*180)+"deg)";
          sq.style.opacity = String(1-p);
          if(p<1) requestAnimationFrame(tick); else sq.remove();
        }
        requestAnimationFrame(tick);
      })(s, i);
    }
  }

  document.querySelectorAll("[data-copy]").forEach(function(btn){
    btn.addEventListener("click", function(){
      var txt = btn.getAttribute("data-copy") || "";
      if(navigator.clipboard) navigator.clipboard.writeText(txt).catch(function(){});
      var orig = btn.textContent;
      btn.textContent = "Copied ✓";
      burst(btn);
      setTimeout(function(){ btn.textContent = orig; }, 1800);
    });
  });

  document.querySelectorAll("[data-chk]").forEach(function(card){
    card.addEventListener("click", function(){
      var done = card.classList.toggle("done");
      var box = card.querySelector(".chk-box");
      if(box) box.textContent = done ? "✓" : "□";
      if(done) burst(card);
    });
  });

  var iframe = document.getElementById("stage-iframe");
  var stageLabel = document.getElementById("stage-label");
  var stageOpen = document.getElementById("stage-open");
  document.querySelectorAll("[data-preview]").forEach(function(chip){
    chip.addEventListener("click", function(){
      document.querySelectorAll("[data-preview]").forEach(function(c){ c.classList.remove("active"); });
      chip.classList.add("active");
      var url = chip.getAttribute("data-preview");
      var lbl = chip.getAttribute("data-label");
      if(iframe && url) iframe.src = url;
      if(stageLabel && lbl) stageLabel.textContent = lbl;
      if(stageOpen && url) stageOpen.href = url;
    });
  });

  var themeBtns = document.querySelectorAll("[data-theme-filter]");
  var searchInput = document.getElementById("style-search");
  var cards = document.querySelectorAll(".style-card");
  var activeTheme = "all";

  function applyFilter(){
    var q = (searchInput ? searchInput.value : "").trim().toLowerCase();
    cards.forEach(function(c){
      var th = c.getAttribute("data-theme");
      var hay = c.getAttribute("data-search") || "";
      var matchTheme = activeTheme === "all" || th === activeTheme;
      var matchQ = !q || hay.indexOf(q) !== -1;
      c.style.display = (matchTheme && matchQ) ? "" : "none";
    });
  }

  themeBtns.forEach(function(b){
    b.addEventListener("click", function(){
      themeBtns.forEach(function(x){ x.classList.remove("active"); });
      b.classList.add("active");
      activeTheme = b.getAttribute("data-theme-filter") || "all";
      applyFilter();
    });
  });
  if(searchInput) searchInput.addEventListener("input", applyFilter);
})();
</script>
</body>
</html>`;
}

/* ---------------- Cloudflare Worker Fetch Handler ---------------- */

export default {
  async fetch(request: Request, env?: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = url.origin;
    const path = url.pathname.replace(/\/+$/, "") || "/";

    // CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // Health check
    if (path === "/health") {
      return Response.json(
        {
          ok: true,
          ...SERVER_INFO,
          styles: DESIGN_STYLES.length,
          license: "MIT",
          mcp: `${origin}/mcp`,
        },
        { headers: CORS_HEADERS }
      );
    }

    // MCP Endpoint: Streamable HTTP (POST /mcp, GET /mcp, DELETE /mcp) + /sse alias
    if (path === "/mcp" || path === "/sse") {
      const mcpHeaders = CORS_HEADERS;

      if (request.method === "DELETE") {
        return new Response(null, { status: 204, headers: mcpHeaders });
      }

      if (request.method === "GET") {
        const accept = (request.headers.get("Accept") || "").toLowerCase();
        if (accept.includes("text/event-stream")) {
          return Response.json(
            {
              error:
                "Method Not Allowed: SSE stream not offered on this stateless MCP endpoint. Use POST /mcp.",
            },
            {
              status: 405,
              headers: {
                ...mcpHeaders,
                Allow: "POST, DELETE, OPTIONS",
              },
            }
          );
        }

        return Response.json(
          {
            ...SERVER_INFO,
            transport: "streamable-http",
            endpoint: `${origin}/mcp`,
            tools: TOOLS.map((t) => t.name),
            stylesCount: DESIGN_STYLES.length,
            license: "MIT",
          },
          { headers: mcpHeaders }
        );
      }

      if (request.method === "POST") {
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json(
            { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } },
            { status: 400, headers: mcpHeaders }
          );
        }

        if (Array.isArray(body)) {
          const results = body
            .map((item) => handleRpcMessage(item, origin))
            .filter((r): r is Record<string, any> => r !== null);
          if (results.length === 0) {
            return new Response(null, { status: 202, headers: mcpHeaders });
          }
          return Response.json(results, { headers: mcpHeaders });
        }

        const response = handleRpcMessage(body as JsonRpcRequest, origin);
        if (response === null) {
          return new Response(null, { status: 202, headers: mcpHeaders });
        }
        return Response.json(response, { headers: mcpHeaders });
      }
    }

    // JSON catalog of styles
    if (path === "/styles" && request.method === "GET") {
      return Response.json(
        DESIGN_STYLES.map((style) => {
          const { html, css, ...meta } = style;
          return {
            ...meta,
            preview_url: `${origin}/styles/${meta.id}`,
          };
        }),
        { headers: CORS_HEADERS }
      );
    }

    // Individual style live HTML showcase: GET /styles/:id
    if (path.startsWith("/styles/") && request.method === "GET") {
      const slug = decodeURIComponent(path.slice("/styles/".length)).replace(/\.html$/, "");
      const style = findStyle(slug);
      if (!style) {
        return new Response(`Style "${slug}" not found`, {
          status: 404,
          headers: CORS_HEADERS,
        });
      }

      return new Response(style.html, {
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "text/html; charset=utf-8",
        },
      });
    }

    // Root landing & catalog page
    if (path === "/" && request.method === "GET") {
      return new Response(renderLandingPage(origin), {
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "text/html; charset=utf-8",
        },
      });
    }

    // Robots: open to everyone — this is a public, open-source resource
    if (path === "/robots.txt" && request.method === "GET") {
      const robots = [
        "User-agent: *",
        "Allow: /",
        "",
      ].join("\n");
      return new Response(robots, {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "public, max-age=86400",
        },
      });
    }

    return new Response("Not Found", { status: 404, headers: CORS_HEADERS });
  },
};
