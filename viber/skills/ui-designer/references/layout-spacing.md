# Layout and spacing

## Spacing token scale

- Every padding, margin and gap on the scale: 4, 8, 12, 16, 24, 32, 40, 48, 64, plus 80, 96, 128 for page level. Never off-scale values (13px, 18px, 25px).
- Define the scale once (CSS custom properties or a framework scale), in rem (4px = 0.25rem), and reference tokens everywhere.
- Tailwind: integer and fractional utilities (`p-4`, `p-0.5` = 2px, `p-1.5` = 6px, `p-px`), never arbitrary values like `p-[13px]`.

## How much white space

- Start with too much and remove until it looks right: cramped is the default failure of generated UIs. Unsure between two adjacent tokens -> the larger.
- Defaults: card/panel padding 24px; form-field vertical gaps 16-24px; gaps between page sections 48-64px; page top/bottom padding 48-96px.
- Mobile: 16px between stacked blocks and form fields, 12px for tight intra-component gaps, 32px before the primary CTA.

## Grouping and proximity

- Space between groups is at least 2 scale steps larger than space within: label -8px- input -24px- next label, never 16px everywhere.
- Headings: 4-8px to their own paragraph, 32-48px before the next heading.
- Padding <= surrounding margin: a card with 16px padding needs >=16px (ideally 24px) between cards.
- Icon + title + description is one locked unit with fixed internal spacing (flex gap).
- Too loose is a failure too: it breaks the link between related elements.

## Containment discipline

- One primary framing move per section, never cards inside cards inside a rounded section container. Flatten: open layout, whitespace, direct alignment.
- A card exists only when elevation communicates hierarchy. Otherwise separate with section-header typography, border-top dividers, `divide-y` rules or background shifts.
- Bento/asymmetric grids: N items = N cells, no filler tile, spans interlocking with no empty corner (`grid-auto-flow: dense` helps); a strict single column below the compact breakpoint.

## Alignment craft

- Side-by-side cards: pin CTAs to the bottom so they form one line; pricing/comparison columns start their feature lists at the same Y (fix the title/price block height).
- Trust the eye over the math: icons beside text, glyphs in circles and text in buttons usually need 1-2px optical nudges; symmetric vertical padding often wants slightly more at the bottom.

## Component sizing on the grid

- Control heights 32px compact, 40px default, 48px large, the same set for buttons and inputs.
- Icons at 16/20/24/32px; line-heights in multiples of 4px.
- At least 8px between adjacent tap targets.

## Breakpoints (mobile-first, min-width)

- Unqueried base styles give a working single-column layout below 600px; layer `min-width` queries upward.
- Use the standard set of the project's framework (Tailwind, Bootstrap), never invented numbers. With none, Material width classes: compact <600dp, medium 600-839dp, expanded 840-1199dp, large 1200-1599dp, extra-large >=1600dp.
- Android height classes when vertical space matters (keyboards, landscape phones): compact <480dp, medium 480-899dp, expanded >=900dp.
- Columns: 4 below 600dp, 8 at 600-839dp, 12 from 840dp. Margins and gutters 16dp up to 719dp, 24dp from 720dp.
- A component used in containers of different widths adapts with `@container`; viewport breakpoints stay for the page layout.

## Big screens and line length

- Center the page in a ~1200-1440px container (`max-width: 80rem; margin-inline: auto; padding-inline: 24px`).
- Full-height sections: `min-height: 100dvh`, never `height: 100vh` (iOS Safari address bar).
- At expanded/large widths add panes or columns (list-detail, sidebar, multi-column card grid) instead of widening a single column.
- Prose: `max-width: 65ch` even in a wider parent; optimal 50-75 characters per line, hard cap 80 (40 CJK).
