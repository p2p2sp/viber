# Accessibility: contrast, focus, non-color signals, targets

## Text contrast (WCAG 2.2 SC 1.4.3, AA)

- Normal text ≥ 4.5:1 against its background. Never round up: 4.499:1 fails.
- Large text ≥ 3:1. Large = ≥ 18pt (~24px) regular or ≥ 14pt (~18.5px) bold: a 16-20px regular heading needs 4.5:1.
- AAA polish target: 7:1 normal, 4.5:1 large.
- On pure white the lightest passing gray for normal text is #767676.
- Placeholders, helper text, captions, timestamps and hover/focus-revealed text all count: no #999 or #AAA placeholder on white.
- Exempt: genuinely disabled controls, logos/brand names, pure decoration.
- Measure every foreground/background pair in every theme (text, placeholders, borders, icons, focus rings, text over scrim), never by eye, and fix failures before delivery.

## UI component and state contrast (SC 1.4.11, AA)

- Everything needed to identify a component or its state ≥ 3:1 against adjacent colors: input borders, checkbox/radio marks, toggle states, functional icons, focus and selected indicators.
- A form input with no other visible indicator needs a border ≥ 3:1 against the page: #DDD on white fails.
- Hover styling is exempt; focused and selected indication is not.

## Focus visibility (SC 2.4.7 AA, SC 2.4.13 AAA)

- NEVER `outline: none`, `outline: 0` or script-removed focus without an equally visible replacement. Every keyboard-operable element shows focus.
- Default: `:focus-visible { outline: 2px solid <high-contrast color>; outline-offset: 2px; }`, not bare `:focus`.
- Minimums: a perimeter at least 2 CSS px thick; ≥ 3:1 between focused and unfocused states of the same pixels; ≥ 3:1 against adjacent colors. A two-color ring (light inner + dark outer) works on any background.

## Never color alone (SC 1.4.1, A)

- Form errors: icon + text message. Statuses: label or icon. Chart series: patterns, direct labels or shapes. Required fields: asterisk or the word "required".
- Links inside body text: underlined by default. Without an underline: ≥ 3:1 against surrounding text AND ≥ 4.5:1 against the background AND the underline returns on hover/focus. Nav/menu links are exempt from the 3:1.

## Accessible names and hidden semantics

- Every icon-only control carries `aria-label` or visually hidden text naming the action ("Close dialog", "Delete item").
- Meaningful images get `alt` text stating what the image conveys.
- Decorative icons/images are hidden (`aria-hidden="true"` or empty `alt=""`).

## Text over images

- Text over images/gradients passes its ratio at EVERY point, against the worst pixel it can sit on: crops and user images move the safe area.
- Fixes: a semi-transparent dark scrim (~50% opacity, 30% is typically too weak), a bottom fade gradient, a blurred region, or a solid/semi-opaque text container.
- Functional icons over imagery: a solid or semi-opaque circle/pill behind, or a drop shadow, to clear 3:1 on any pixel.

## De-emphasis without low contrast

- Secondary text = smaller size, lighter weight, whitespace, position, never lightness below the 4.5:1 floor.
- Page too dense -> remove or collapse content, never gray it down.
- Grayed-out styling only for genuinely disabled controls.

## Touch / pointer targets

- Web ≥ 24×24 CSS px (SC 2.5.8 AA), iOS ≥ 44×44 pt, Android ≥ 48×48 dp with 8dp+ between targets, visionOS 60×60 pt; AAA asks 44×44 CSS px. Anything a finger touches: 44-48px.
- WCAG AA exception: an undersized target passes if a 24 CSS px circle centered on it intersects no other target or such circle.
- On the 8px grid: 48px controls, or a 40px control with its hit area expanded to 48px.

## Resize and spacing resilience

- Text resizes to 200% without horizontal scrolling (SC 1.4.4): relative units, never fixed-height text containers.
- Content survives user overrides (SC 1.4.12): line-height 1.5x, paragraph spacing 2x, letter spacing 0.12x, word spacing 0.16x. No `overflow: hidden` on text.
- Never `user-scalable=no` or `maximum-scale=1`; keep `width=device-width, initial-scale=1`.
