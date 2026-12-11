# Web Design Styles MCP 🎨

> **200 bespoke, open-source, MIT-licensed design systems — zero auth, zero fee, one MCP endpoint.**

[![MCP](https://img.shields.io/badge/MCP-Protocol%202025--03--26-blue?style=flat-square)](https://modelcontextprotocol.io)
[![Status](https://img.shields.io/badge/Status-Remote%20Active-brightgreen?style=flat-square)](https://web-design-styles-mcp.anilgoud-gunda.workers.dev)
[![Styles](https://img.shields.io/badge/Design%20Styles-200%20MIT-FE90E8?style=flat-square)](https://web-design-styles-mcp.anilgoud-gunda.workers.dev)
[![Live Showcase](https://img.shields.io/badge/Live%20Showcase-Explore-F7CB46?style=flat-square)](https://web-design-styles-mcp.anilgoud-gunda.workers.dev)
[![License](https://img.shields.io/badge/License-MIT-0A0A0A?style=flat-square)](LICENSE)

![Web Design Styles MCP — 200 Bespoke MIT Design Systems](docs/gallery-preview.png)

---

## 💡 The Problem

Every AI coding assistant (Cursor, Claude Code, OpenCode, Windsurf) defaults to the exact same frontend aesthetics:
- Generic gradients, rounded white/dark cards, and stock typography
- Zero distinct brand personality or border/shadow physics

**Web Design Styles MCP** equips your AI agents with **200 bespoke, production-grade open-source design systems (`01–200`)** — each with its own unique CSS architecture, `:root` custom properties, Tailwind v4 `@theme` exports, typography stacks, layout laws, and self-contained reference HTML/CSS blueprints.

Everything is MIT-licensed and public. No Pro vault, no API keys, no paywall.

---

## 🚀 Quick Install

Remote Streamable HTTP MCP endpoint (stateless, zero auth required):
```text
https://web-design-styles-mcp.anilgoud-gunda.workers.dev/mcp
```

### 1. Claude Code CLI

```bash
claude mcp add --transport http web-design-styles https://web-design-styles-mcp.anilgoud-gunda.workers.dev/mcp
```

### 2. Cursor / Windsurf (`mcp.json`)

```json
{
  "mcpServers": {
    "web-design-styles": {
      "url": "https://web-design-styles-mcp.anilgoud-gunda.workers.dev/mcp"
    }
  }
}
```

### 3. OpenCode (`opencode.json`)

```json
{
  "mcp": {
    "servers": {
      "web-design-styles": {
        "type": "remote",
        "url": "https://web-design-styles-mcp.anilgoud-gunda.workers.dev/mcp",
        "oauth": false
      }
    }
  }
}
```

---

## 🛠️ Available MCP Tools & Exports

| Surface | Description | Example Usage |
| :--- | :--- | :--- |
| `list_design_styles` | Browse all 200 styles with IDs, categories, color palettes, theme, typography, and live preview URLs. Filter by `query`, `theme` (`light`/`dark`), or `category` (`tactile`, `saas`, `editorial`, `retro`, `brutalist`, `minimal`, `industrial`, `cultural`). | `{ "category": "tactile", "theme": "dark" }` |
| `preview_design_style` | Tiny **SVG thumbnail** + key facts (palette, theme, motif, tagline) for a style — so an agent can decide which one to use *before* fetching the full blueprint. | `{ "style": "11" }` |
| `get_design_style` | Fetch the complete blueprint for any style (`01–200`) in `html` (default), `css-vars`, `tailwind` (Tailwind v4 `@theme`), or `shadcn` (drop-in shadcn/ui `globals.css` tokens). | `{ "style": "171", "format": "shadcn" }` |
| `recommend_design_style` | Ranks the top 3 matching design systems for your project brief with rationale and ready-to-use tokens. | `{ "project_description": "CLI developer tool" }` |
| `design://styles/{id}` | Native `text/html` MCP Resource for every style (`01–200`). | `design://styles/01-swiss-international-typographic` |
| `apply_design_style` | MCP Prompt template to restyle an existing page while keeping real content intact. | `style: "04", target: "index.html"` |

---

## 🎨 The 200 Curated Design Systems

All 200 styles are hand-crafted and open source (MIT) — zero repetitive color-swap templates. Below is the headline selection; the full catalog is available via `list_design_styles` and the [live showcase](https://web-design-styles-mcp.anilgoud-gunda.workers.dev).

| # | Style Name | Theme | Highlights |
| :-: | :--- | :-: | :--- |
| **01** | **Swiss International Typographic** | Light | 12-column 1px grid, Helvetica display, Signal Red `#E30613` |
| **02** | **Swiss Brutalist** | Light | Exposed 2px seams, stark `#0A0A0A` hover inversion |
| **03** | **Pixel Mono Retro-Tech** | Dark | Terminal `#0A0A0A`, `#3ECF8E` highlight blocks, 100% monospace |
| **04** | **Tactile Hardware Receipt** | Light | Putty & thermal paper, dotted rules, Butter Yellow `#F5D740` |
| **05** | **Glassmorphism Dark UI** | Dark | Translucent frosted panels, 1px specular hairlines |
| **06** | **Brutalist Minimal Audio** | Light | Vinyl-sleeve grey paper, Signal Green `#3DFF57` LED meters |
| **07** | **Editorial Ink Print** | Dark | Charcoal letterpress, outlined display type, Coral `#E0705A` notes |
| **08** | **Pixel Arcade Retro 90s** | Light | Terracotta & cream, 5px hard offset shadows, Cyan `#2BB0C4` |
| **09** | **Vintage Sign-Paint Craft** | Light | Warm cream canvas, saddle brown & sage olive placards |
| **10** | **Retro Mac OS Monochrome** | Light | 1-bit Finder window chrome, checkerboard dither |
| **11** | **Dark Developer Obsidian** | Dark | `#0B0B0C` void, editorial serif display + SF Mono code showcase |
| **12** | **Retro Windows 98** | Light | 2px 3D bevels, `#000080` title bars, classic desktop teal |
| **13** | **Retro 8-bit NES Gaming** | Light | Fat 4px borders, pixel shadows, RPG dialogue frames |
| **14** | **Minimal Monochrome Gallery** | Dark | Pure `#050505` gallery wall, quiet museum proportions |
| **15** | **Pop-Brutalist Bold Fintech** | Light | Warm paper collided with neon pink & lime sticker chips |
| **16** | **BlockFrame Neobrutalist** | Light | 4px black borders, 8px offset shadows, dot-grid canvas |

Styles `17–200` add the wider frontier — editorial print & magazine craft, neon & arcade, industrial engineering & precision, retro computers & consoles, tactile 3D & dimensional surfaces (`151–170`), modern flagship product/AI/spatial interfaces (`171–180`), artisanal material surfaces (`181–190`), and iconic civic/editorial/instrument systems (`191–200`) — see the full catalog in the [live showcase](https://web-design-styles-mcp.anilgoud-gunda.workers.dev).

---

## 🛠️ Local Development

```bash
npm run build:catalog  # Generate the 200-style bundle (styles/ + data/metadata/ → src/generated-styles.ts)
npm run check:catalog  # Verify catalog integrity (200/200, unique ids/slugs/CSS templates)
npm run dev            # Local Wrangler Worker dev server
npm test               # Runs end-to-end MCP & endpoint verification
```

---

## 🤝 Contributing

Want to add a new bespoke design system? See [CONTRIBUTING.md](CONTRIBUTING.md). Every PR is automatically checked by `npm run check:catalog` (enforcing unique CSS architecture, zero `<script>` tags, and zero external URLs).

---

## ⚖️ License

All styles, code, and documentation in this repository are open source under the [MIT License](LICENSE) (see [NOTICE](NOTICE)). You may use, copy, modify, and ship them freely — no attribution required beyond the license notice.

---

## 👤 Author

Crafted by **Anil Goud Gunda**
- Live Showcase: [web-design-styles-mcp.anilgoud-gunda.workers.dev](https://web-design-styles-mcp.anilgoud-gunda.workers.dev)
- Email: [anilgoud.gunda@gmail.com](mailto:anilgoud.gunda@gmail.com)
