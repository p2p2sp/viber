# Motion patterns - where a static surface takes motion, and how

Every pattern first passes the gate of motion.md and keeps its easing, duration, performance and reduced-motion rules.

## Where a static page comes alive - the hunt list

Sweep these seams and expect to reject most candidates:

- Pressable elements with no `:active` state -> `transform: scale(0.97)` (range 0.95-0.98), `transition: transform 160ms ease-out`. Destructive actions confirmed with a plain click -> hold-to-confirm fill (below).
- Content that swaps, appears or vanishes instantly (`{isOpen &&`, `display: none` toggles, route content) -> entrance from `scale(0.95)` + `opacity: 0`, ease-out; accordions that snap open -> height + opacity (the one tolerated height animation).
- Panels, popovers, menus with no connection to their trigger -> scale in with `transform-origin` at the trigger; surfaces that exit another way than they entered -> symmetric paths.
- A grid or list popping in all at once on an occasionally-seen page -> stagger (below).
- Draggable/swipeable elements that snap with no physics -> springs, velocity dismissal, rubber-banding (below).
- Rare, high-emotion moments rendered flat: first-run, empty states, success, celebration.

## Scroll-reveal budget

- Per page: one orchestrated entrance (typically the hero) plus at most 1-2 scroll reveals. Every other section renders with no scroll trigger.
- Hard rule: content is visible without JS and in a full-page screenshot. The unanimated state IS the visible state: a JS-added class enables the animation, never the visibility.

## Springs

For drag with momentum, an element that should feel alive, or a gesture the user can interrupt or reverse: springs carry velocity through an interruption.

```js
{ type: "spring", duration: 0.5, bounce: 0.2 }             // easier to reason about
{ type: "spring", mass: 1, stiffness: 100, damping: 10 }   // more control
```

Bounce 0.1-0.3, only for drag-to-dismiss and playful moments; none in most UI.

## clip-path recipes

`clip-path: inset(t r b l)`: each value eats in from that side.

- Reveal on scroll: `inset(0 0 100% 0)` -> `inset(0 0 0 0)` when the element enters the viewport (IntersectionObserver, once), the clipped start set by JS only; counts against the scroll-reveal budget.
- Hold-to-confirm: a colored overlay clipped `inset(0 100% 0 0)`; on `:active` to `inset(0 0 0 0)` over 2s linear; on release back in 200ms ease-out; plus `scale(0.97)` press feedback.
- Tab indicator with a perfect color transition: duplicate the tab list, style the copy active, clip it to the active tab, animate the clip.
- Comparison slider: overlay two images, clip the top with `inset(0 50% 0 0)`, drive the inset from the drag position.

## Gestures and drag

- Dismiss on velocity (`Math.abs(distance) / elapsedMs` above ~0.11), never only on a distance threshold: a flick is enough.
- Rubber-band at boundaries: dragging past an edge moves less the further it goes.
- Capture the pointer once dragging starts, and ignore extra touch points until it ends.

## Stagger

30-80ms between items, capped at ~8 children. Never block interaction while it plays. Trigger it with IntersectionObserver or CSS scroll timelines, never a scroll listener. Typical item: `opacity: 0` + `translateY(8px)` to rest, 300ms ease-out.

## Masking imperfect crossfades

A crossfade that shows two overlapping states despite tuned easing and duration: add `filter: blur(2px)` during the transition.
