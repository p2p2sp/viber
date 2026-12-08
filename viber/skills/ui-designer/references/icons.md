# Icons

- Use one system icon library (Lucide, Phosphor or a peer) for consistent stroke width and legibility across scales, retuned to the surface - the stock set as scaffolded is itself a tell (anti-slop.md).
- No emoji as UI icons. Notion's emoji use is a brand-specific exception, not a SaaS standard.
- No icon library available (single-file deliverable, no dependencies)? Inline the SVG paths - never fall back to emoji or unicode glyphs.
- Inline SVG craft: set `fill`/`stroke` to `currentColor` so the icon inherits the surrounding text color, use `viewBox="0 0 24 24"`, and include a `<title>` element naming what the icon means. For outlined styles, use round line caps and joins.
- Design icons at 24px, then verify legibility at both 16px and 48px - detail that vanishes at 16px does not belong in the icon.
- Match icon style to context: outlined with a ~2px stroke for dense app UI, filled for mobile nav bars and toolbars, duotone for marketing surfaces. Hold one style per product (-> distinctiveness.md consistency lock) unless an existing product icon set already dictates otherwise.
