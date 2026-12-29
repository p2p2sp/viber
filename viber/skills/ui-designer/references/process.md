# Design process and handoff

## Problem framing

- Anchor the work in ONE problem statement, "How might we ...", grounded in a user need, never a feature request.
- Findings from testing feed back into the problem statement.

## Wireframe fidelity ladder

Escalate only after the previous rung is validated.

- Lo-fi: layout and functionality skeleton only; validates structure.
- Mid-fi: real buttons and text fields, no visual detail; validates flows.
- Hi-fi: final look and feel; the fidelity for user testing.

## Redesign levers - in this order, by lift per unit of risk

1. Typography refresh.
2. Spacing and rhythm: scale, grouping, section padding.
3. Color recalibration: neutrals, accent discipline, contrast fixes.
4. Interaction states and motion layer.
5. Hero recomposition.
6. Full block replacement, only when a section is unsalvageable.

Never change silently: URL slugs, primary nav labels, form field names/order (breaks analytics and autofill), the logo, legal/consent copy. Never regress an existing accessibility win.

## Finish checklist - what generated builds forget

- A custom 404 page; back navigation from every page.
- A "skip to content" link; visible focus everywhere.
- Legal footer links (privacy, terms); a real favicon, legible at 16px and in a single color.
- Client-side form validation wired, not just styled.
- No dead `#` hrefs: link for real or visibly disable.
- A social share image (`og:image`, 1200x630), critical content centered.

## Developer handoff

Every component ships with:

- Exact px dimensions, corner radius, and type (face, weight, size/line-height, letter-spacing).
- All spacing: margins, padding, gaps between stacked blocks and page-level rhythm.
- Responsive behavior.
- Interactive states (default/hover/active/disabled) with duration and easing for every interaction (-> motion.md).

Annotate layouts with element names, dimensions, margins and states. Tag readiness, e.g. `STATUS: READY FOR DEV | VERSION 1.0`.
