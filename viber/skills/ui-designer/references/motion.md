# Motion - the rules every animation obeys

A short list of high-conviction moments beats motion everywhere, and sometimes the best animation is none.

## The gate - every animation passes all four, in order

1. **Frequency** - how often will a user see it?
   - 100+ times/day or keyboard-initiated (shortcuts, command palette, core navigation): no animation, ever.
   - Tens of times/day (hover, list navigation, frequent toggles): near-imperceptible, or nothing.
   - Occasional (modals, drawers, toasts, settings): standard animation.
   - Rare / first-time (onboarding, empty states, success, celebration): the only tier for delight, bounce, generous stagger or a longer beat.
2. **Purpose** - one of: feedback (press scale, hold-to-confirm), spatial consistency (toast exits the edge it entered), state indication (morphing button, expanding accordion), preventing a jarring change (content that would teleport), explanation (marketing/onboarding demos), delight (rare tier only). Cannot name it -> do not build it.
3. **Speed** - it fits the duration budget below.
4. **Function** - data the user is reading or acting on never moves for style. A pointer-tracking effect only when the pointer position is the content (a canvas, a map, a drawing tool).

## Easing

- Entering or exiting, and the default -> `ease-out`.
- Moving / morphing on screen -> `ease-in-out`.
- Hover / color change -> `ease`.
- Constant motion (marquee, progress) -> `linear`.
- **Never `ease-in` on UI**: it delays the moment the user is watching.

Built-in CSS easings are too weak for deliberate animation. Extend the project's easing/duration tokens when it has them, never a parallel system; otherwise:

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
```

Another curve comes from easing.dev or easings.co, never hand-rolled.

## Duration

- Button press feedback: 100-160ms.
- Tooltips, small popovers: 125-200ms.
- Dropdowns, selects: 150-250ms.
- Modals, drawers: 200-500ms.
- Marketing / explanatory: can be longer.

**Every other UI animation stays under 300ms.** Once one tooltip is open, adjacent ones open instantly, with no delay or animation.

## Physicality

- **Never animate from `scale(0)`**: start from `scale(0.9-0.97)` + `opacity: 0`.
- **Popovers scale from their trigger**: `transform-origin: var(--transform-origin)` (Base UI). Modals stay centered.
- Prefer percentages in `translate()` to px: they are relative to the element's own size (`translateY(100%)` hides a drawer of any height).

## Interruption, enter, exit

- **Transitions, not keyframes, for anything triggered rapidly** (toasts, toggles): transitions retarget from the current value, keyframes restart from zero.
- Entry without JS state: `@starting-style` (fallback: a `data-mounted` attribute set in an effect).
- **Exit the way it entered**, through the same edge, and faster than it entered.
- **Asymmetric timing where the user is deciding**: slow on the deliberate phase (hold-to-confirm: 2s linear), snappy on the response (release: 200ms ease-out).
- Everything entering at once -> 30-80ms stagger.

## Performance

- **Never animate layout properties** (`width`/`height`/`margin`/`padding`/`top`/`left`); `height` is tolerated only for accordions.
- Never `transition: all`: name the exact properties.
- `transform` and `opacity` are the base. Blur, `filter`, `backdrop-filter` and shadow may express focus and depth, `clip-path` and masks reveal: one material idea per sequence, bounded to an isolated region, measured on the target device.
- Set `transform` on the element directly, never through a CSS variable on its parent: that recalculates every child.
- Framer Motion shorthands (`x`, `y`, `scale`) run on the main thread: use `animate={{ transform: "translateX(100px)" }}`.
- CSS for predetermined motion, JS for dynamic/interruptible; WAAPI (`element.animate()`) gives JS control with CSS performance.
- Blur stays under 20px.
- `will-change: transform` only while animating.
- `backdrop-filter: blur` only on fixed/sticky elements (nav, overlays), never on scrolling containers. Grain/noise lives on a `position: fixed; pointer-events: none` layer.

## Accessibility gates - ship with the animation

- `@media (prefers-reduced-motion: reduce)`: fewer and gentler, not zero. Keep opacity/color transitions, drop transform-based movement. Infinite loops, parallax and scroll-driven effects collapse to static, entrances to plain visibility.
- Hover motion only inside `@media (hover: hover) and (pointer: fine)`: touch fires false hovers.
- Content is visible by default: JS adds motion, never visibility.
- At most one orchestrated entrance plus 1-2 scroll reveals per page.

## Cohesion and feel-checks

- Match the product's personality: a playful component can be bouncier, a professional dashboard is crisp and fast.
- When feel cannot be judged from code (a crossfade, a spring's bounce): play it at 2-5x duration or frame by frame in the DevTools animation inspector, and test gestures on a real device.
