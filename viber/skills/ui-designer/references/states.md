# Component states

## Loading states - tier by expected duration

- Under ~1s: show nothing.
- ~1-10s: looped spinner plus a text label ("Loading comments…"), never a static "Please wait".
- Over 10s, and any upload, download or file conversion: determinate progress bar or step wizard, never a skeleton.
- Skeletons only for full-page or container content that loads within ~10s: gray boxes where the real text, images and cards will land, never frame-only (header + footer + blank body), with a subtle left-to-right shimmer, ~1-2s loop.
- Submit buttons: on click the button itself goes to loading (inline spinner next to the label, interaction blocked via `aria-disabled` + click guard, not `disabled`).
- Reserve space for async content: explicit dimensions or `aspect-ratio` on images, embeds and late blocks. Webfonts: `font-display: swap` plus a metric-similar fallback.
- An AI/LLM response streams as it arrives, never a spinner until it is complete.

## Empty states

- Branch on loading BEFORE emptiness: never flash "No records" while a fetch is in flight.
- Every empty state says why it is empty ("No records for the selected date range"), how it gets populated ("Star favorites to list them here"), and gives a direct CTA ("Create project").
- First-use = onboarding: explain the feature's value, lead with the creation CTA. No-results = recovery: keep the query visible in the search box and offer related categories, alternative queries or popular items, never only "try different keywords".

## Error states

- Place the message next to the field or element that caused it, never only in a toast or top-of-page summary.
- High-contrast red + icon + text, never color alone.
- Say what went wrong and how to fix it: "Card number must be 16 digits", not "Invalid input" or an error code.
- Preserve the user's typed input.

## Optimistic UI

- High-confidence, reversible mutations (delete a row, toggle, like, reorder, send): update the view immediately, reconcile in the background.
- Always design the rollback: on failure restore the prior state and show an adjacent error.
- Reversible destructive actions (delete a row, archive) get a time-boxed Undo ("Deleted. Undo", ~5-10s) instead of a confirm; hold the real commit until the window closes. Confirm dialogs only for irreversible or high-stakes actions.
- Never optimistic for low-confidence or high-stakes writes (payments, irreversible or slow server-validated operations): show a pending state and an explicit confirmed result.

## Toasts and async status

- Toasts auto-dismiss in 3-5s (an undo toast keeps its longer window), never steal focus, and announce via `aria-live="polite"`; `assertive` only for errors.
- Any other async status change (a background save, a result arriving) gets an `aria-live` region. Form-field errors use `role="alert"`.

## Disabled

- The on-surface (text) color at 38% opacity for label and icon, 12% for the container, not a bespoke gray. The label stays legible.
- No hover/pressed layer, no elevation, `cursor: default`.
- Prefer `aria-disabled="true"` with a click guard over the `disabled` attribute: the control stays in tab order. Add a nearby hint saying what unlocks it.

## Hover, focus, pressed

- A translucent state layer in the component's content color: hover 8%, focus 12%, pressed 12%, dragged 16% (e.g. a pseudo-element with `background: currentColor`), or one step on the accent scale, or a border/elevation change. One layer at a time: disabled > loading > pressed > focus > hover.
- Lowering opacity (`hover:opacity-90`) is not a hover state: it reads as disabled. Text contrast stays at full strength in every state.
- Hover transitions ~150-200ms on named properties (`background-color`, `border-color`, `transform`, `box-shadow`), never `transition: all`. Set `cursor: pointer`.
- Pressed feedback within 100-150ms, with a physical cue on `:active`: `scale(0.98)` or `translateY(1px)`.
- Screen transitions = cross-fade + horizontal slide (timing -> motion.md).
- Never remove the focus outline without a replacement (recipe -> accessibility.md).

## Browser surfaces

- Theme from the palette what ships with browser defaults: `::selection`, `caret-color`, `scrollbar-color`, focus rings, `text-underline-offset`. Native behaviour stays.
