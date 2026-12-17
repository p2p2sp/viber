# Landing, marketing and pricing pages

A tell below is legitimate only when the brief asks for it: as an unexamined default it marks the page as generated.

## Page skeleton tells

- The canonical section SEQUENCE is a tell in itself, even when every individual section passes every ban below: centered hero -> cards -> numbered steps -> feature grid -> centered CTA. A page that runs this order end to end reproduces the generic skeleton no matter how the sections are dressed. Minimums: at least one fully asymmetric or full-bleed section; at least one section of visibly different density or temperature than its neighbors; never two adjacent sections in the same card-on-slab language.
- Centered hero + two CTAs over a dark mesh gradient - the single most common generated opening.
- Three equal cards in a row as the feature section. Use a 2-column zig-zag, an asymmetric grid (e.g. 2fr 1fr 1fr), or a horizontal scroll instead.
- The centered section header stacked above every section: eyebrow, centered H2, centered 1-2 line subtitle. At most 2 centered section headers per page - elsewhere set the heading left, or fold it into the content instead of announcing the section.
- The same left-text / right-image split repeated down the page. Never twice in a row; cap alternating zig-zag runs at 2; a layout family (3-col cards, full-width quote, split text+image) appears at most once per page, and an 8-section page needs at least 4 different families.
- Uniform section rhythm: every section the same density, alignment, and scale. Vary density, image-to-text ratio, alignment, and tempo deliberately - calmer sections between denser ones, so the page reads as paced, not as repeated slabs. Constant section padding is its own tell: vertical rhythm changes deliberately too - a tight section right after a spacious one reads as paced, uniform padding down the whole page reads as templated.

## Hero discipline

- The H1 never exceeds 2-3 lines. A 4-line hero headline is a container-width or font-size error, not a copy problem: widen the heading container and clamp() the size down until the count holds - or cut words.
- The hero stack holds at most 4 text elements: (brand strip OR nothing) + headline + subtext of at most ~20 words + CTAs (1 primary, at most 1 quiet secondary). If the value proposition needs more than 20 words, the proposition is unclear, not the limit too tight.
- Banned inside the hero: pill tags, fake stats (the stat hero of big number + small label + supporting stats + gradient accent included), badges, trust micro-strips, pricing teasers, feature bullets, avatar rows. All of it moves below; a logo wall goes under the hero, never in it.
- The badge above the headline is the default opener of every generated hero, in all its costumes: the eyebrow pill with a leading status dot ("dot + Now available", "dot + New"), the bordered chip announcing a release, the gradient "AI-powered" tag, the "Backed by X" strip. It is not a neutral container choice - it is the first thing that marks the page as templated. Never above the headline: real, current news goes below it, as plain text on the grid.
- First-viewport test on a small laptop: headline, supporting text, one visible CTA, one focal point - without exposing the whole product in one crowded view.
- The hero image is in the initial HTML with `fetchpriority="high"`, never `loading="lazy"`; only media below the first viewport loads lazily.

## Composition

- Show the real product: lightly skewed, in-perspective screenshots of actual modules ("skewed graphics") instead of generic flat icons - a polished real interface builds trust no stock icon can. Never fake a product screenshot with styled divs.
- This principle is backed by CRO case studies (e.g. StatusCake's landing test replacing an abstract hero with real UI screenshots), but no verified universal uplift numbers exist - never quote specific conversion percentages as fact.
- Communicate benefits, not technical internals: presentation over complexity; perceived visual quality drives perceived product value.
- Hero archetype by message: text-left / visual-right is the default trust-builder; center-aligned suits one short, strong statement; a bento grid organizes many features into one scannable block. Pick by content, not taste.
- Hero internal spacing: ~8px heading-to-subtext, ~32px before the CTA - tight proximity binds the lockup, the larger gap sets the CTA apart (scale -> layout-spacing.md).
- Progressive disclosure over infinite scroll: prefer a "Load more" button to auto-infinite-scroll on browse/marketing pages - it hands the user control and keeps the footer reachable, which infinite scroll pushes permanently out of reach.
- Flavor is the deliberate style layer (corner radius, grain/texture, color temperature) tuned to brand personality: a friendly brand takes larger radii and warmer hues; a professional/enterprise one takes sharp edges, restraint, and a neutral palette. Choose one flavor and hold it system-wide; radii still snap to the spacing scale (-> layout-spacing.md).

## Decoration tells

- Version labels in a hero ("V0.6", "BETA", "EARLY ACCESS") outside a genuine launch; version footers ("v1.4.2", "Build 0048") on marketing pages.
- Fake photo credits ("Field study no. 12"), weather/locale/time strips ("LIS 14:23 · 18°C"), mock-poetic section labels ("From the field", "On our desks").
- Scroll cues of any kind ("Scroll to explore", bouncing chevrons, numbered scroll markers) - the bottom of the viewport does not need a label.
- Fake div-built product screenshots (fake terminals, fake task lists, fake dashboards) - use a real screenshot, a real working mini component, or nothing.
- Logo walls built from styled text wordmarks, category labels under logos, unreadable micro-logo tickers. Real logos, sized to read, or no logo wall.

## Copy tells

- Uniform sentence rhythm: every line the same medium length, every section closing on a one-line summary, bold-label bullets ("**Fast:** we do X") down a marketing page. Vary length, cut the closers, and let a fragment stand where a fragment is the point.
- Banned headline formulas: "<Verb> your <noun> with AI", "The <adjective> way to <verb>", "Everything you need to <verb>", "Meet <Product>", "The future of <noun>", "<Noun>, reimagined", "Built for the modern <noun>", and paired two-word imperatives with full stops ("Ship faster. Scale smarter."). A headline says what the product does and for whom, in the subject's own vocabulary.
- One CTA label per intent per page: "Get in touch", "Contact us" and "Let's talk" are the same intent - pick one label and reuse it in nav, hero, and footer. CTA labels fit one line, at most ~3 words.
- The default CTA tail: "Ready to get started?" or "Start building today" as the closing-section headline, with "No credit card required" under the button. Write the closing line from the actual next step the reader takes, and keep the reassurance only when it is a true fact about the offer.
- Testimonials: at most ~3 lines of quote, attribution = name + role (+ company), never a bare name; real typographic quotes or none.
- Stat rows and charts only where the domain logically needs them - no three identical stat columns ("99% satisfaction / 10x faster / infinite scale"). Otherwise keep proof human: quotes, real-workflow screenshots, timelines.

## Pricing and plans

- Max 3-4 plans; cut low-margin "Hobby" tiers. Name the top tier "Enterprise", not "Business" - high-volume needs signal a large organization wanting corporate features.
- Price is the largest visual element in a plan card; the plan name is secondary.
- Expose the annual discount explicitly.
- Upsell via "What's next": on the current-plan view, list the features unlocked by the next tier.
- Show trust elements: a visible contact email and the saved payment method - removes friction at the decision point.
