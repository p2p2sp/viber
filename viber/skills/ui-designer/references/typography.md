# Typography

## Type ramp - fixed roles, never invented sizes

- Every font-size comes from a fixed ramp with named roles: snap one-off sizes (13px, 15px, 17px, 19px) to the nearest step.
- Default ramp, Material Design 3, px font-size/line-height (large, medium, small):
  - Display: 57/64, 45/52, 36/44, weight 400 - short hero text, numerals
  - Headline: 32/40, 28/36, 24/32, weight 400 - page-level headings
  - Title: 22/28 (weight 400), 16/24 (500), 14/20 (500) - card headers, dialog titles
  - Body: 16/24, 14/20, 12/16, weight 400 - paragraphs
  - Label: 14/20, 12/16, 11/16, weight 500 - buttons, captions, inputs
- Ramp membership is binding, role mapping a guide: a full-width 48px CTA may step up to 16px/600.
- Operate/Read surfaces: no oversized text, it looks bloated. Persuade/Experience surfaces follow the display ramp below.

## Persuade surfaces - the display ramp

- Marketing section headings come from the display scale: a headline-to-body gap of roughly 2x the document ramp's. An h1 at display size followed by 24px h2s reads as documentation.
- Extreme weight contrast is a legitimate tool: pair 100 and 900, not 400 and 700.
- With no imagery budget, oversized type is the imagery: texture and composition.

## Body text

- Default 16px / 1.5. Dense secondary text only: 14px / ~1.43.
- No running text below 12px, no text at all below 11px.
- Paragraph spacing ~1em-1.5em, never 0.
- Left-align; `text-align: justify` is banned for UI copy.
- `text-wrap: balance` on headings, `text-wrap: pretty` on body paragraphs.
- Rem units, no fixed-height text containers: text survives 200% zoom.

## Line-height - inverse to font size, unitless per role

- Body 12-16px: 1.4-1.6. Sub-headings 20-24px: ~1.3. Large headings 28-36px: 1.15-1.25. Display 45px+: 1.0-1.12.
- Scale with measure: narrow columns (<50ch) ~1.5, wide text blocks up to 2.0.

## Measure (line length)

- `max-width: 65ch` on every paragraph container; optimal 50-75 characters per line, hard ceiling 80 (40 CJK).

## Letter-spacing - varies by size

- Display 36px+: slightly negative (-0.25px, up to -0.02em).
- Headlines 24-32px: 0. Body: 0 to +0.5px.
- Small labels/captions 11-14px: +0.1px to +0.5px.
- ALL-CAPS text always: +0.05em to +0.1em.
- SF system fonts are tracked by the OS.

## Hierarchy - size + weight + color, never more typefaces

- To emphasize at the same size, step the weight up.
- Weights on Operate/Read surfaces: 400 for display/headline/body, 500-600 for titles, labels, buttons. No heavy weights at display sizes.
- One typeface family per UI by default, hard max 2. If pairing: contrast classification (serif headings + sans body), match x-heights; prefer a superfamily (Roboto + Roboto Serif + Roboto Mono, IBM Plex) or one variable family.
- Align a leading icon to the adjacent text's cap-height and size it near that cap- or x-height.

## Data display

- Mute the label, amplify the value: label 12-14px, regular, muted gray; value ~2x label size, bold, maximum contrast. Good: `Earnings` 12px gray, `$4,981.00` 28px bold. Never the inverse.
- Bold the number, mute the unit: `1634` bold dark + `sqft` regular gray.
- Trend deltas ~12px, semantically colored, immediately beside the value.
- Format numbers: thousands separators, currency, one-decimal percentages, abbreviations where space is tight (`$4,981.00`, `2,121`, `3.2%`, `12.4k`).
- Columns and stacks of numbers: `font-variant-numeric: tabular-nums` or a mono face.

## Forms and links

- Reading order: goal (heading, e.g. "Sign in") -> inputs -> primary CTA -> alternatives. Secondary actions ("Sign up") are text links, never equal-weight buttons next to the CTA.
- Field labels: ALL-CAPS or bold, distinct from content.
- Placeholders: visibly lighter than input text yet ≥ 4.5:1, never used as the label.
- Links: underline or a clearly distinct color vs static text.
