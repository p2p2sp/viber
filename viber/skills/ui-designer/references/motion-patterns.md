# Motion patterns - where a static surface takes motion, and how

Every pattern below first passes the gate of motion.md and keeps its easing, duration, performance and reduced-motion rules.

## Where a static page comes alive - the hunt list

Sweep these seams; each is a known class of genuine opportunity. Gate every candidate; expect to reject most.

- Feedback gaps: pressable elements with no `:active` state -> `transform: scale(0.97)`, `transition: transform 160ms ease-out` (subtle: 0.95-0.98; applies to any pressable element). Destructive actions confirmed with a plain click -> hold-to-confirm fill (clip-path recipe below).
- Teleporting state: content that swaps, appears, or vanishes instantly (conditional renders, route content, expanding sections) -> fade/scale entrance from `scale(0.95)` + `opacity: 0`, ease-out; accordions that snap open -> height + opacity transition (the one tolerated height animation).
- Missing spatial story: panels, popovers, menus appearing with no connection to their trigger -> scale in with `transform-origin` at the trigger; dismissable surfaces exiting a different way than they entered -> symmetric paths.
- Group entrances: a grid or list popping in all at once on an occasionally-seen page -> stagger (below).
- Gesture seams: draggable/swipeable elements that snap with no physics -> springs, velocity dismissal, rubber-banding (below).
- Delight budget: rare, high-emotion moments rendered flat - first-run, empty states, success, celebration.

Useful sweeps: conditional renders with no transition (`{isOpen &&`, `display: none` toggles), `onClick` on elements with no `:active`/transition styles, accordion markup, drag handlers, entering lists, empty-state and success components.

## Scroll-reveal budget

- Per page: one orchestrated entrance (typically the hero) plus at most 1-2 further scroll-reveal moments; every other section renders visible by default, no scroll trigger at all.
- Fade-up-on-scroll applied to every section is a named generated-look tell (anti-slop.md) - the budget is the fix, spend it deliberately.
- Hard rule: content is visible without JS and in a full-page screenshot. Initial `opacity: 0` on content that only a scroll handler later reveals is an accessibility, SEO and share-card defect, not a stylistic choice.
- Progressive enhancement only - a JS-added class enables the animation, never the visibility. The unanimated state IS the visible state; JS adds motion on top, it does not gate whether content is there.

## Springs

Use when motion is drag with momentum, an element that should feel alive, a gesture the user can interrupt or reverse, or decorative mouse-tracking (interpolate with a spring instead of tying the value directly to the pointer - direct coupling feels artificial).

```js
{ type: "spring", duration: 0.5, bounce: 0.2 }             // Apple-style - easier to reason about
{ type: "spring", mass: 1, stiffness: 100, damping: 10 }   // traditional physics - more control
```

Keep bounce 0.1-0.3 and avoid it in most UI - reserve for drag-to-dismiss and playful moments. Springs carry velocity through an interruption (keyframes restart from zero), so they are the tool for gestures the user may reverse mid-motion.

## clip-path recipes

`clip-path: inset(t r b l)` - each value eats in from that side; hardware-accelerated, no extra DOM.

- Reveal on scroll: `inset(0 0 100% 0)` -> `inset(0 0 0 0)` when the element enters the viewport (IntersectionObserver, `{ once: true }`) - counts against the scroll-reveal budget.
- Hold-to-confirm: colored overlay clipped `inset(0 100% 0 0)`; on `:active` transition to `inset(0 0 0 0)` over 2s linear; on release snap back 200ms ease-out; add `scale(0.97)` press feedback.
- Tab indicators with perfect color transitions: duplicate the tab list, style the copy active, clip it to the active tab, animate the clip.
- Comparison sliders: overlay two images, clip the top with `inset(0 50% 0 0)`, drive the inset from drag position.

## Gestures and drag

- Momentum dismissal: do not require a distance threshold - compute velocity (`Math.abs(distance) / elapsedMs`) and dismiss above ~0.11; a flick should be enough.
- Rubber-band at boundaries: dragging past a natural edge moves less the further it goes - real things slow before stopping, never hit an invisible wall.
- Pointer capture once dragging starts, so the drag survives the pointer leaving the element.
- Ignore extra touch points after a drag begins (`if (isDragging) return`) - prevents jumps when fingers switch.

## Stagger

Group entrances cascade with 30-80ms between items; longer delays feel slow. Cap at ~8 children - beyond that the tail feels laggy. Stagger is decorative: never block interaction while it plays. Trigger it with IntersectionObserver or CSS scroll timelines, never a scroll listener.

```css
.item { opacity: 0; transform: translateY(8px); animation: fadeIn 300ms ease-out forwards; }
.item:nth-child(2) { animation-delay: 50ms; }
.item:nth-child(3) { animation-delay: 100ms; }
@keyframes fadeIn { to { opacity: 1; transform: translateY(0); } }
```

## Masking imperfect crossfades

When a crossfade shows two overlapping states despite tuned easing/duration, add subtle `filter: blur(2px)` during the transition - blur blends the states into one perceived transformation.
