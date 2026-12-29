# AI-slop tells - recognize and remove

The patterns a model reaches for when no one decides otherwise. Each is legitimate when the brief explicitly asks for it (sole exception: the eyebrow); as an unexamined default it marks the design as generated.

Entropy meta-rule: any recommendation repeated at scale becomes the next default, so justify each decision from the subject, never swap one ready-made look for another. "Safe escape" looks are second-generation tells: emerald or green instead of purple, navy plus glow instead of a mesh gradient, cream plus serif plus terracotta instead of Inter-and-gradient, Space Grotesk plus Instrument Serif instead of Inter. So is cloning one recognizable product, and so are the six current clone looks when unbriefed:

- near-black plus subtle grain, 1px low-contrast borders, gray body text and small radius
- near-black with one bright acid-green or vermilion accent
- pure black-and-white with monospace micro-labels and hairline grid lines
- the broadsheet: hairline rules, zero radius, dense newspaper-style columns
- brutalist-lite: thick black borders, hard offset shadows, one acid yellow
- glassy bento tiles on dark

## Layout tells

- The count reflex: 3 features, 3 steps, 3 tiers, 3 testimonials, 4 KPI tiles on one page. Counts come from the content: break at least one group off the house count (2, 5, 7 items), or merge and cut to the true one.
- Cardocalypse: at most ~50% of page content lives inside cards, and the most important feature gets a unique, non-card treatment. The rest can be a plain list or an editorial layout.
- An icon in a rounded square above a title.
- Box-in-box-in-box: cards inside cards inside a rounded section container. One primary framing move per section.
- Bento grids with dead cells: N items = N cells, spans interlock, no filler tile, no empty corner. 3-5 intentional cells beat 8 messy ones.

## Visual tells

- The purple-blue "AI gradient" (violet-to-indigo, indigo-to-cyan and neighbors), neon glows, glowing edges, floating blobs, mesh-blob backgrounds. A gradient needs a reason in the brief or subject, and then it is not that arc.
- Grain or noise over a gradient. Texture comes from the subject (paper, print, film, fabric, sensor noise) at one deliberate strength, never as a default hero overlay.
- Glassmorphism on everything: `backdrop-filter` on nav, modals, cards and badges alike. Translucency is for ONE floating layer over content that must stay visible behind it, never a card skin.
- Gradient text on large headings. Emphasize with size, weight, or the accent as one flat color.
- Inter + near-black + one bright accent as the automatic look. Inter is fine for neutral product UI, not as the unexamined answer to every brief.
- The escape pairing: Space Grotesk (or Clash Display, Bricolage Grotesque) headings plus Instrument Serif italic accents. Justify a pairing from the subject's world, or ship one well-tuned family (-> distinctiveness.md).
- Untouched framework defaults: stock Tailwind slate/zinc with indigo-600 or violet-600, shadcn/ui exactly as scaffolded (card header stack, button variants, stock Lucide, default radius). Retune neutrals, accent, radius and density before shipping.
- Emoji as UI icons, in headings, tab labels or leading bullets. Use the one icon family, or text alone.
- Mixed icon sets or stroke weights. One family, one stroke weight; stock Lucide is itself a default: retune size, stroke and corners, swap in a family that matches the type's voice, or draw the few icons that carry meaning.
- Icons picked by keyword: rocket for launch, lightning for fast, shield for secure, brain or sparkles for AI. Sparkles read as generated on sight, as an icon, a gradient "AI" badge or an "Ask AI" button. Draw from the product's own world, or ship the label alone.
- A colored 3-4px bar on a card edge meaning "this one matters", an accent-tinted 1px border around every card, a different accent hue per card in a row. Rank cards by content, size or position.
- One serif-italic word inside a sans-serif H1, or an italic serif pull-quote in a sans page. Emphasize with weight or italic of the SAME family.
- Light or dark picked by category or reflex, permanent dark mode included. Pick from the use scene: who, where, under what ambient light.
- Monospace as a costume for "technical": mono belongs to code, data and measurement.
- A system face (Impact, Arial Black, the platform sans) as the display voice of a surface that sets its own look. Source and self-host a face that fits.
- A circle, polygon or radial-gradient cutout approximating a photographed subject's edge. Derive the matte from the image, ship a cut-out asset, or drop the effect.
- The gray-on-gray dark mode: near-black canvas, mid-gray body text, 5%-white borders, every layer in one narrow luminance band. Build dark from measured luminance steps (4-6% between layers) and a real text-contrast floor (-> color.md).

## Interaction and motion tells

- Fade-up-on-scroll on every section: keep to the reveal budget (-> motion-patterns.md).
- Content invisible without JS: initial `opacity: 0` or equivalent on real content is a hard defect.
- Custom cursors and pointer effects: a beam or glow trailing the cursor, a spotlight across a hero, a gradient border chasing the pointer, tilt-on-hover 3D cards, magnetic buttons. Only when the pointer position is the content (a canvas, a map, a drawing tool).
- Micro-animations scattered on everything, and `transition: all`. Name the properties and the duration per component (-> motion.md).
- Buttons that only fade on hover (`hover:opacity-90`, `opacity: .8`): they read as disabled. Change the accent step, background, border or elevation at full text contrast (-> states.md).
- The uniform hover lift: every card rising `translateY(-4px)` with a bigger shadow, clickable or not. Hover feedback marks only what is actionable.

## Craft tells - they survive every restyle

- Spacing off the scale: one-off values (`mt-[13px]`, `py-7` beside `py-8`), unequal gaps between parallel elements, 32px above one section heading and 24px above the next (-> layout-spacing.md).
- Card padding larger than the gap between cards, group spacing equal to intra-group spacing.
- `rounded-2xl` plus `shadow-lg` at the same strength on every surface. Lock one radius scale and one elevation ramp per surface.
- Optical misalignment: an icon off its label's cap-height, a glyph off-center in its circle, CTAs at different heights across side-by-side cards, pricing feature lists starting at different Y.
- Type sizes off the ramp (13px, 15px, 17px) mixed with ramp values (-> typography.md).

## Decoration tells - banned by default

- An eyebrow or kicker above a heading, in a hero or a section. Banned outright, the one tell no brief earns back: delete the label.
- Section numbers ("01 / INDEX", "SECTION 02") on content that is not a sequence.
- Sparklines, progress rings and soft-shadowed rounded rectangles standing in for content.
- Decorative status dots and pulsing "live" indicators: only for real semantic state, at most one per section.
- Middle-dot spam: at most one "·" per metadata line.
- Mono-caps strips ("DESIGN · BUILD · SHIP"), vertical rotated text, decorative crosshairs and hairline grids that encode nothing.

## App and AI-surface tells

- The canonical dashboard: icon sidebar left, top bar with search + bell + avatar, a row of 4 KPI cards with trend arrow and sparkline, one chart, one table. Open with the surface's real primary job (the queue, the document, the map, the one number that decides something) and let the rest follow.
- The centered "How can I help you today?" with four suggestion cards, a typewriter headline, a floating chat bubble bottom-right. Suggestions ship only when they come from real context or history.

## Copy and demo-content tells

- Banned filler: Elevate, Seamless, Unleash, Next-Gen, Revolutionize, Transformative, Game-changer, Delve, Empower, Supercharge, Effortless, Streamline, Cutting-edge, Robust, Leverage, Harness, "unlock your potential", "powered by AI", "in seconds", "10x", "say goodbye to". Use concrete verbs.
- Banned cadences: "It's not just X, it's Y" in any variant; adjective triads ("fast, simple, secure") as the value proposition.
- Em and en dashes anywhere in visible copy. Use a plain hyphen, a comma, a colon, or two sentences.
- Fake brands and people: Acme, Nexus, Flowbit, Quantumly, NovaCore, SmartFlow; John Doe, Jane Smith. Invent contextual, realistic, locale-appropriate names; every person gets a distinct avatar, never an egg placeholder.
- Round fake numbers: 50%, 99.99%, $100.00, 1234567. Use organic data: 47.2%, $99.40, +1 (312) 847-1928, non-uniform dates. Never Lorem Ipsum: write real draft copy.
- Before shipping, re-read every visible string: cute-but-wrong wordplay, unclear referents and mock-poetic micro-copy are worse than boring copy.
