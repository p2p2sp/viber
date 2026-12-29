# Landing, marketing and pricing pages

A tell below is legitimate only when the brief asks for it.

## Page skeleton tells

- The canonical SEQUENCE, even when each section passes every ban: centered hero -> cards -> numbered steps -> feature grid -> centered CTA. Minimums: one fully asymmetric or full-bleed section; one section of visibly different density or temperature than its neighbors; never two adjacent sections in the same card-on-slab language.
- Centered hero + two CTAs over a dark mesh gradient.
- Three equal cards in a row as the feature section. Use a 2-column zig-zag, an asymmetric grid (e.g. 2fr 1fr 1fr) or a horizontal scroll.
- A centered header (eyebrow, H2, 1-2 line subtitle) above every section. At most 2 centered section headers per page; elsewhere set the heading left or fold it into the content.
- The same left-text / right-image split down the page. A layout family (3-col cards, full-width quote, split text+image) appears at most twice per page, never in the same orientation twice in a row; an 8-section page needs at least 4 families.
- Uniform rhythm: every section the same density, alignment, scale and padding. Vary density, image-to-text ratio, alignment and vertical padding deliberately: calmer sections between denser ones, a tight one after a spacious one.

## Hero discipline

- The H1 never exceeds 2-3 lines: widen the container, `clamp()` the size down, or cut words.
- At most 4 text elements: optional brand strip + headline + subtext of at most ~20 words + CTAs (1 primary, at most 1 quiet secondary).
- Banned inside the hero: pill tags, fake stats (big number + small label + gradient accent), badges, trust micro-strips, pricing teasers, feature bullets, avatar rows. Move them below; a logo wall goes under the hero.
- Never a badge above the headline: the pill with a status dot ("Now available", "New"), the bordered release chip, the gradient "AI-powered" tag, the "Backed by X" strip. Real, current news goes below the headline, as plain text on the grid.
- First viewport on a small laptop: headline, supporting text, one visible CTA, one focal point, never the whole product crowded in.
- The hero image is in the initial HTML with `fetchpriority="high"`, never `loading="lazy"`; only media below the first viewport loads lazily.

## Composition

- Show the real product: lightly skewed, in-perspective screenshots of actual modules instead of flat icons. Never quote conversion percentages for it as fact: no verified universal numbers exist.
- Communicate benefits, not technical internals.
- Hero archetype by message: text-left / visual-right is the default trust-builder; centered suits one short, strong statement; a bento grid organizes many features into one scannable block.
- Hero spacing: ~8px heading-to-subtext, ~32px before the CTA.
- On browse/marketing pages prefer "Load more" to infinite scroll: it keeps the footer reachable.
- One flavor (corner radius, texture, color temperature) held system-wide: a friendly brand takes larger radii and warmer hues, an enterprise one sharp edges, restraint and a neutral palette. Radii snap to the spacing scale.

## Decoration tells

- Version labels in a hero ("V0.6", "BETA", "EARLY ACCESS") outside a genuine launch; version footers ("v1.4.2", "Build 0048").
- Fake photo credits ("Field study no. 12"), weather/locale/time strips ("LIS 14:23 · 18°C"), mock-poetic section labels ("From the field", "On our desks").
- Scroll cues of any kind ("Scroll to explore", bouncing chevrons, numbered markers).
- Fake div-built product screenshots (terminals, task lists, dashboards): use a real screenshot, a real working mini component, or nothing.
- Logo walls of styled text wordmarks, category labels under logos, unreadable micro-logo tickers. Real logos, sized to read, or none.

## Copy tells

- Uniform sentence rhythm: every line the same medium length, every section closing on a one-line summary, bold-label bullets ("**Fast:** we do X"). Vary length and cut the closers.
- Banned headline formulas: "<Verb> your <noun> with AI", "The <adjective> way to <verb>", "Everything you need to <verb>", "Meet <Product>", "The future of <noun>", "<Noun>, reimagined", "Built for the modern <noun>", paired two-word imperatives ("Ship faster. Scale smarter."). A headline says what the product does and for whom, in the subject's own vocabulary.
- One CTA label per intent per page, reused in nav, hero and footer ("Get in touch", "Contact us" and "Let's talk" are one intent). One line, at most ~3 words.
- "Ready to get started?" or "Start building today" as the closing headline, "No credit card required" under the button. Write the closing line from the actual next step; keep the reassurance only when true.
- Testimonials: at most ~3 lines, attribution = name + role (+ company), never a bare name; real typographic quotes or none.
- Stat rows and charts only where the domain needs them, never three identical columns ("99% satisfaction / 10x faster / infinite scale"). Otherwise human proof: quotes, real-workflow screenshots, timelines.

## Pricing and plans

- Max 3-4 plans; cut low-margin "Hobby" tiers. Name the top tier "Enterprise", not "Business".
- Price is the largest element in a plan card; the plan name is secondary.
- Expose the annual discount explicitly.
- On the current-plan view, list the features the next tier unlocks ("What's next").
- Show a contact email and the saved payment method at the decision point.
