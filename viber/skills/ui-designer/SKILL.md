---
name: ui-designer
description: Professional UI/UX design standards to avoid AI slop. Use when the look of an interface is the goal - a new screen or page, a redesign, a UI review or critique, choosing colors, type, spacing, layout or motion, or a UI that looks generic or AI-generated. Not for a small functional change.
allowed-tools: Read, Grep, Glob, Bash(sh:*), Bash(node:*), Bash(cat:*)
---

# Professional UI Design

## Apply the AI Slop filter before reasoning about anything

`anti-slop.md` is preloaded as the last section of this file: never read it again. Only if that section is empty or holds an error instead of the tells, read `${CLAUDE_SKILL_DIR}/references/anti-slop.md` in full before anything else in this skill starts.

- Applies to every job size - a whole page, one component, a color question, a code review, a one-line fix - and applies even when a design system, brief, or token set already exists.
- Apply it before proposing anything. The tells it names are your own statistical defaults; they have to leave the candidate set before the first decision, not get scrubbed out of a finished draft.
- Keep it active for the rest of the run: every palette, layout family, section sequence, icon, headline and demo value is checked against it at the moment it is chosen, not at the end.

## The bar

- Give every color, size and space one deliberate signal, so the user never guesses where to look or what to do next.
- Remove until only the signal remains: UI is attention management, not decoration, and shouting everywhere at once is the amateur failure.

## Surface mode - name the visitor's success first

Before any design decision, name what the visitor's success looks like on this surface. Choose from the requested surface, not the product: a tool's landing page is still Persuade; a fashion brand's docs are still Read.

- **Persuade** - the visitor decides and acts: landing pages, marketing, pricing. Design earns attention and action.
- **Operate** - the visitor completes a task: app UI, dashboards, forms, settings, admin. Scanability, consistency and platform expectations outrank expression; brand lives in precise details.
- **Read** - the visitor understands something: docs, articles, help, changelogs. Structure for comprehension first, then make staying worth it.
- **Experience** - the visitor is inside the work itself: portfolios, galleries, showcases. The artifact leads from the first viewport; the interface recedes.

## Job - read only what it needs

A backticked `<name>.md` below is a file of `${CLAUDE_SKILL_DIR}/references/`; the References section, preloaded near the end of this file, says what each one decides. Read a file whole, once, at the step that needs it: never all of them up front.

- A new surface or a redesign -> the whole Design pass.
- A review or critique -> every reference whose subject the surface holds, then `qa.md`. Judge against them, the non-negotiables and the slop filter.
- One component, one decision or a question -> the references of its subject only, then the checks of `qa.md` it touches.
- A wireframe, the order of a redesign's levers, the finish checklist of a whole site or a developer handoff spec -> `process.md`.
- Any Persuade or Experience job, whatever its size -> `landing.md` first: its tells join the slop filter.

## Design pass - apply in this order

1. **Aesthetic direction** - a new Persuade/Experience surface: write the mandatory concept brief and show it to the user -> `concepting.md`. Then ground the direction in the subject, refuse every AI-default look the slop filter catalogs, and pick one signature element -> `distinctiveness.md`. An Operate/Read surface inside a look the project already has skips this step.
2. **Layout skeleton** - spacing scale, grouping, grid, max-width -> `layout-spacing.md`; app navigation and chrome -> `app-shell.md`; a mobile app -> `mobile.md`.
3. **Hierarchy & type** - one focal point per screen, fixed type ramp, mute labels / amplify values, on Persuade surfaces section headings from the display scale -> `typography.md`.
4. **Color** - neutral foundation + elevation, a scarce 100-900 accent scale, dark mode by physiology, OKLCH theming -> `color.md`; contrast, focus and non-color cues, settled with the palette and not at QA -> `accessibility.md`; a token system of the project's own -> `tokens.md`.
5. **Components & states** - loading/empty/error designed -> `states.md`; then each subject the surface holds: `cards.md`, `overlays.md`, `forms.md`, `data-display.md`, `icons.md`.
6. **Motion** - only where the frequency gate allows it: purposeful enter/exit, press feedback, one orchestrated moment - never motion everywhere -> `motion.md`; a static surface that should come alive, scroll reveals, springs, gestures -> `motion-patterns.md` too.
7. **Flow psychology** - only on conversion surfaces (onboarding, signup, upgrade, pricing) -> `ux-psychology.md`.
8. **QA** - the contrast script below, then every check of `qa.md`; never ship on "looks fine".

## Non-negotiables - every screen

- One primary CTA per screen; the accent color appears **only** where interaction is required - a scarce functional signal, not a surface fill.
- Text contrast ≥ 4.5:1 (≥ 3:1 for large text and UI components), verified in **every theme the surface ships** - dark mode is a second set of pairs to check, never an inversion that inherits the light-mode result. Verify with the contrast script, never by eye.
- Every spacing and component size sits on the 4/8px scale. Space between groups > space within groups; padding ≤ surrounding margin.
- Font sizes only from the type ramp. Body 16px / line-height 1.5, line length ≤ 75ch. Hierarchy via size + weight + color - never by adding typefaces.
- Red and green are reserved for system error/success states. Never decorative, never red logout.
- Every interactive element has visible hover, `:focus-visible`, and disabled states. A hover that only lowers opacity is not a state - change background, border, or elevation, and keep text contrast at full strength. No `outline: none` without an equal replacement.
- Every async view exists in at least 3 designed states: loading, empty, error.
- Color is never the only signal - pair it with icon, text, or underline.
- Touch targets: web ≥ 24×24 CSS px (WCAG AA legal floor), iOS ≥ 44×44 pt, Android ≥ 48×48 dp. Design anything a finger touches to 44-48px, not the web floor.
- In data display the value dominates, the label is muted - never equal weight.
- Motion: `transform`/`opacity` are the base, never a layout property (`width`/`height`/`margin`/`padding`/`top`/`left`), `transition: all`, `ease-in`, a start from `scale(0)`, or a cursor-tracking beam, spotlight or tilt. UI durations under 300ms (modals and drawers up to 500ms), none on keyboard-initiated or 100+/day actions, `prefers-reduced-motion` handled (gentler, not zero).
- Demo content is real content: no Acme/John Doe/Lorem Ipsum, no fake round numbers (47.2%, not 50%), no cliche marketing verbs (Elevate, Seamless, Unleash).
- No dark patterns: no fake urgency, scarcity, progress, or anchors; defaults never work against the user. Full rules: `ux-psychology.md`.
- Never output an em dash (U+2014) or an en dash (U+2013) anywhere - not in UI copy, microcopy, code, comments, or reports. Always use a plain hyphen (-).

## Design-system precedence

When the project already defines its own design system - a token set, a design spec, or documented brand/UI guidelines - those authoritative values override this skill's generic absolutes: apply the project's own type ramp, spacing scale, and color system, never a second one alongside them. This skill stays advisory: it reasons about the project's system, never overwrites it.

A token set binds palette, typography, radii and spacing - it is not a composition concept or art direction. A new Persuade/Experience surface still requires the full concept brief (`concepting.md`), expressed in the project's tokens.

## Scope discipline

- **The brief wins.** Honor aesthetics, eras, fonts, and palettes the user pinned - even when they conflict with this skill's anti-generic warnings. Redirecting a clear brief toward your own taste is failure; only accessibility, anti-dark-pattern rules and the eyebrow ban of the slop filter stay non-negotiable.
- **Refinement preserves; redesign replaces.** Refinement keeps the incumbent identity, behavior, and copy, touching only what is in scope - ask before rewriting factual copy or adding claims. Redesign keeps product truth, content, and function, but treats the old look as evidence and anti-reference. Never split the difference into polish on a discarded look.

## Contrast script

Resolve the `node` command via `sh "${CLAUDE_SKILL_DIR}/scripts/check_node.sh"` first (`NODE_MISSING` -> skip with a note that Node.js >= 22.18 is required), then run `<resolved node cmd> "${CLAUDE_SKILL_DIR}/scripts/check_contrast.ts" FG BG [TYPE] [FG BG [TYPE] ...]` for every text/background and component/background pair. TYPE = `normal` (default, 4.5:1) | `large` (3:1) | `ui` (borders/icons/focus, 3:1) - exit 1 means a pair failed the AA threshold for its own type; exit 2 means bad input or usage.

## References - preloaded `index.md`

If this section is empty or holds an error instead of the list, read `${CLAUDE_SKILL_DIR}/references/index.md`.

!`cat "${CLAUDE_SKILL_DIR}/references/index.md" 2>&1`

## AI Slop filter - preloaded `anti-slop.md`

!`cat "${CLAUDE_SKILL_DIR}/references/anti-slop.md" 2>&1`
