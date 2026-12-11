# Contributing to Web Design Styles MCP

Thank you for helping grow **Web Design Styles MCP**! Every style in this repository is a genuinely bespoke, self-contained HTML/CSS design system released under the **MIT License**.

## Core Quality Rule: Bespoke Only (Zero Templates)

Every style must have its **own unique CSS architecture, layout geometry, surface treatment, typography, and signature visual**. Color/font swaps of an existing layout will be rejected automatically by `npm run check:catalog`.

## How to Add a New Style

1. **Create the HTML spec sheet** in `styles/{NNN}-{slug}.html` (e.g. `styles/201-your-style-slug.html`).
   - **Self-contained**: No `<script>` tags, no external URLs (no Google Fonts CDN, no remote images). System font stacks and inline `<svg xmlns="http://www.w3.org/2000/svg">` only.
   - **Required markup**:
     - Unique `<title>Your Style Name — Spec Sheet</title>`
     - `<style>` block with a semantic `:root { ... }` variable block
     - Hero `<p class="sub">...</p>` description (used by the catalog builder)
     - Showcase sections: navigation, hero + signature art, typography specimen, color palette swatches, bespoke UI components, signature plate, and footer.
2. **Add metadata** to `data/metadata/` (either append to the latest metadata file or create a new range file like `styles-201-210.json`):
   ```json
   {
     "slug": "your-style-slug",
     "number": "201",
     "name": "Your Style Name",
     "theme": "light",
     "palette": [
       { "name": "Canvas", "hex": "#FAF9F5", "role": "Primary background" },
       { "name": "Surface", "hex": "#FFFFFF", "role": "Elevated cards" },
       { "name": "Ink", "hex": "#1F1E1D", "role": "Primary text" },
       { "name": "Accent", "hex": "#D97757", "role": "Primary CTAs" }
     ],
     "typography": "System Serif display + crisp sans body + SF Mono labels.",
     "layoutRules": [
       "Rule 1 describing grid/spacing/surfaces.",
       "Rule 2 describing border/radius/shadow physics.",
       "Rule 3 describing typographic hierarchy."
     ],
     "bestFor": ["SaaS", "editorial", "portfolios", "dashboards", "docs"],
     "keywords": ["minimal", "warm", "serif", "clean", "modern"],
     "tagline": "Short 3–6 word tagline",
     "motif": "Short 2–4 word visual motif"
   }
   ```
3. **Update the expected total** in `scripts/check-catalog.mjs` (`TOTAL`) and `test-mcp.mjs`.
4. **Run the full verification suite**:
   ```bash
   npm run build:catalog
   npm run check:catalog
   npm test
   ```
5. **Open a Pull Request** — GitHub Actions runs `build:catalog`, `check:catalog`, and `npm test` automatically on every PR.

## What `npm run check:catalog` Enforces

- Contiguous numbering `01..N` with zero gaps or duplicates
- Exact 1:1 match between `styles/*.html` filenames and `data/metadata/*.json` slugs
- Unique `<title>` across the entire catalog
- **Unique CSS layout template** (rejects copy-pasted stylesheets that only swap `:root` or hex colors)
- Zero `<script>` tags and zero external `http://` / `https://` URLs (except `w3.org/2000/svg`)
- Valid `:root`, `<style>`, and `<p class="sub">` blocks

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
