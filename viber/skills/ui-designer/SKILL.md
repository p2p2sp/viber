---
name: ui-designer
description: UI/UX design standards against AI slop. Use when the look of an interface is the goal - a new screen, a redesign, a UI review, colors, type, layout, motion. Not for a small functional change.
allowed-tools: Read, Grep, Glob, Bash(sh:*), Bash(node:*), Bash(cat:*)
---

# Professional UI Design

## AI Slop filter first

`anti-slop.md` is preloaded as the last section of this file: never read it again. Only if that section is empty or holds an error, read `${CLAUDE_SKILL_DIR}/references/anti-slop.md` in full before anything else.

- Applies to every job size, one-line fixes and reviews included, and even when a design system, brief or token set exists.
- The tells are your own statistical defaults: drop them from the candidates before the first decision, and check every palette, layout family, section sequence, icon, headline and demo value against them the moment you choose it, never only at the end.

## The bar

- Give every color, size and space one deliberate signal, so the user never guesses where to look or what to do next.
- Remove until only the signal remains.

## Surface mode

Before any design decision, name what the visitor's success looks like on this surface. Choose by the requested surface, not the product: a tool's landing page is still Persuade, a fashion brand's docs are still Read.

- **Persuade** - the visitor decides and acts: landing, marketing, pricing. Design earns attention and action.
- **Operate** - the visitor completes a task: app UI, dashboards, forms, settings, admin. Scanability, consistency and platform expectations outrank expression; brand lives in precise details.
- **Read** - the visitor understands something: docs, articles, help, changelogs. Structure for comprehension first.
- **Experience** - the visitor is inside the work itself: portfolios, galleries, showcases. The artifact leads from the first viewport, the interface recedes.

## Job - read only what it needs

A backticked `<name>.md` is a file of `${CLAUDE_SKILL_DIR}/references/`; the References section below says what each decides. Read a file whole, once, at the step that needs it, never all up front.

- A new surface or a redesign -> the whole Design pass.
- A review or critique -> every reference whose subject the surface holds, then `qa.md`. Judge against them, the non-negotiables and the slop filter.
- One component, one decision or a question -> the references of its subject only, then the checks of `qa.md` it touches.
- A wireframe, the order of a redesign's levers, the finish checklist of a whole site or a developer handoff spec -> `process.md`.
- Any Persuade or Experience job, whatever its size -> `landing.md` first: its tells join the slop filter.

## Design pass - in this order

1. **Aesthetic direction** - a new Persuade/Experience surface: write the concept brief and show it to the user -> `concepting.md`, then direction and signature element -> `distinctiveness.md`. An Operate/Read surface inside a look the project already has skips this step.
2. **Layout skeleton** -> `layout-spacing.md`; app navigation and chrome -> `app-shell.md`; a mobile app -> `mobile.md`.
3. **Hierarchy and type**, one focal point per screen -> `typography.md`.
4. **Color** -> `color.md`; contrast, focus and non-color cues, settled with the palette and not at QA -> `accessibility.md`; a token system of the project's own -> `tokens.md`.
5. **Components and states** -> `states.md`, then each subject the surface holds: `cards.md`, `overlays.md`, `forms.md`, `data-display.md`, `icons.md`.
6. **Motion**, only where its frequency gate allows -> `motion.md`; a static surface that should come alive, scroll reveals, springs, gestures -> `motion-patterns.md` too.
7. **Flow psychology**, only on conversion surfaces (onboarding, signup, upgrade, pricing) -> `ux-psychology.md`.
8. **QA** - the contrast script below, then every check of `qa.md`; never ship on "looks fine".

## Non-negotiables - every screen

- One primary CTA per screen; the accent color appears **only** where interaction is required, never as a surface fill.
- Text contrast ≥ 4.5:1 (≥ 3:1 for large text and UI components) in **every theme the surface ships**, verified with the contrast script, never by eye.
- Every spacing and component size sits on the 4/8px scale. Space between groups > space within groups; padding ≤ surrounding margin.
- Font sizes only from the type ramp. Body 16px / line-height 1.5, line length ≤ 75ch. Hierarchy via size + weight + color, never by adding typefaces.
- Red and green only for system error/success states and trend semantics. Never decorative, never a red logout.
- Every interactive element has visible hover, `:focus-visible` and disabled states. A hover that only lowers opacity is not a state. No `outline: none` without an equal replacement.
- Every async view has at least 3 designed states: loading, empty, error.
- Color is never the only signal: pair it with icon, text or underline.
- Touch targets: web ≥ 24×24 CSS px (WCAG AA floor), iOS ≥ 44×44 pt, Android ≥ 48×48 dp. Anything a finger touches: 44-48px.
- In data display the value dominates, the label is muted.
- Motion: `transform`/`opacity` as the base; never a layout property (`width`/`height`/`margin`/`padding`/`top`/`left`), `transition: all`, `ease-in`, a start from `scale(0)`, or a cursor-tracking beam, spotlight or tilt. Under 300ms (modals and drawers up to 500ms), none on keyboard-initiated or 100+/day actions, `prefers-reduced-motion` handled (gentler, not zero).
- Demo content is real content: no Acme/John Doe/Lorem Ipsum, no fake round numbers (47.2%, not 50%), no cliche marketing verbs (Elevate, Seamless, Unleash).
- No dark patterns: no fake urgency, scarcity, progress or anchors; defaults never work against the user (-> `ux-psychology.md`).
- Never output an em dash (U+2014) or an en dash (U+2013) anywhere: UI copy, code, comments, reports. Use a plain hyphen (-).

## Design-system precedence

A project's own design system (token set, design spec, documented brand/UI guidelines) overrides this skill's values: apply its type ramp, spacing scale and colors, never a second set beside them, and never overwrite it.

A token set is not a composition concept: a new Persuade/Experience surface still needs the full concept brief, expressed in the project's tokens.

## Scope discipline

- **The brief wins.** Honor aesthetics, eras, fonts and palettes the user pinned, even against this skill's anti-generic warnings. Only accessibility, the anti-dark-pattern rules and the eyebrow ban stay non-negotiable.
- **Refinement preserves; redesign replaces.** Refinement keeps identity, behavior and copy and touches only what is in scope: ask before rewriting factual copy or adding claims. Redesign keeps product truth, content and function, and treats the old look as evidence and anti-reference. Never split the difference into polish on a discarded look.

## Contrast script

Resolve the `node` command via `sh "${CLAUDE_SKILL_DIR}/scripts/check_node.sh"` first (`NODE_MISSING` -> skip with a note that Node.js >= 22.18 is required), then run `<resolved node cmd> "${CLAUDE_SKILL_DIR}/scripts/check_contrast.ts" FG BG [TYPE] [FG BG [TYPE] ...]` for every text/background and component/background pair. TYPE = `normal` (default, 4.5:1) | `large` (3:1) | `ui` (borders/icons/focus, 3:1). Exit 1: a pair failed its threshold; exit 2: bad input or usage.

## References - preloaded `index.md`

If this section is empty or holds an error, read `${CLAUDE_SKILL_DIR}/references/index.md`.

!`cat "${CLAUDE_SKILL_DIR}/references/index.md" 2>&1`

## AI Slop filter - preloaded `anti-slop.md`

!`cat "${CLAUDE_SKILL_DIR}/references/anti-slop.md" 2>&1`
