# Icons

- One icon library (Lucide, Phosphor or a peer), one style per product, one stroke weight, retuned to the surface: the stock set as scaffolded is a generated-look tell. An existing product icon set wins.
- Never emoji or unicode glyphs as UI icons. No library available (single-file deliverable) -> inline the SVG paths.
- Inline SVG: `fill`/`stroke` set to `currentColor`, `viewBox="0 0 24 24"`, round line caps and joins for outlined styles, and a `<title>` naming the meaning (decorative: `aria-hidden="true"` instead).
- Design at 24px, verify at 16px and 48px: detail that vanishes at 16px does not belong.
- Style by context: outlined with a ~2px stroke for dense app UI, filled for mobile nav bars and toolbars, duotone for marketing surfaces.
