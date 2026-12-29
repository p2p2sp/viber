# Forms

## Validation timing

- Validate a field on blur, never on first focus, on page load, or while the user types in a field not yet in error.
- Fixed-length inputs (ZIP, phone, card number) may validate the moment the expected character count is reached.
- Once a field IS in error, re-validate on every keystroke and remove the error the instant the input becomes valid.
- Validate empty required fields only on submit, never on blur.
- Keystroke validation only where live feedback IS the feature (password strength, username availability, character counters), debounced.

## Error message placement and copy

- Place each error directly below its input or next to its label, always visible: never only in a tooltip or a top-of-form summary, never in a modal.
- In an error summary of a long form, every entry links to its field. On failed submit move keyboard focus to the first invalid field.
- Copy: name the field, state precisely what is wrong, say how to fix it with an example of the expected format: `The date field is in the wrong format; it should be similar to 17/09/2013`, never `Invalid input`.
- Ban "invalid", "illegal", "incorrect", "forbidden", "An error occurred", error codes and humor; 7th-8th grade reading level or lower.

## Error state visuals and accessibility

- Red border + warning icon + red error text in a heavier weight, never color alone.
- `aria-invalid="true"` on the input, the message linked via `aria-describedby`, injected errors announced with `role="alert"` (`aria-live="polite"` for as-you-type feedback).
- On failed submit, prefix the page `<title>` with the error count ("3 Errors - Billing Address").
- Never animate the error text or fade feedback out.

## Recovery and submit behavior

- PRESERVE all user input when validation fails, a full-page round-trip included: the wrong value stays in the field.
- Keep the submit button enabled and run full validation on click; never a disabled submit as the validation gate.
- When the same error recurs 3+ times, offer extra help or an alternative path instead of the same message.
- Positive inline confirmation (green check) only on high-uncertainty fields (password strength, username/email availability, coupon codes), not on name or city.

## Required vs optional marking

- On checkout-length forms mark BOTH: asterisk (*) on required labels AND the text "(optional)" on optional ones, in the label, never as placeholder text. Never rely on a page-level "All fields required" note.
- Always mark an optional phone field: users who assume it is required abandon.
- State constraints (password rules, formats, character limits) as persistent helper text near the field before typing starts.

## Mobile input mechanics

- Input font-size 16px or larger on mobile: iOS Safari auto-zooms a focused field below it.
- Semantic `type` (`email`, `tel`, `url`, `number`) plus `inputmode` (`numeric`, `decimal`).
- Real `autocomplete` tokens (`name`, `email`, `postal-code`, `cc-number`), never blanket `autocomplete="off"`.

## Smart defaults

- Pre-fill every field with the most common sensible choice, from known data where it exists, and prefer a small closed set to an open input. Defaults never work against the user (no pre-checked upsells or marketing consents).
- Put the payoff in the CTA label: "See 12 results", not "Search".
- Auto-apply beneficial values (a promo code) visibly and removably, never silently.
- Hide advanced options behind a collapsed "Advanced" section.

## Form page layout

The create or edit page of a main record (-> overlays.md). The project's design system and its existing pages set the values.

- Two zones: the main one on the left with the fields that say what the record is, a right one with the properties that say how it is handled.
- Main zone: a value the user types, or the reason the record exists. Right zone: a value picked from a list or holding a default, and each property the record's detail view shows in a side aside.
- Under 2 fields for the right zone: one zone, as wide as the main zone of a two-zone page.
- The longest input (an editor, a description) is the widest and tallest control of the page.
- Two fields share a row only when both are short and belong together; every other field takes a full row of its zone. Never a grid of unrelated fields.
- Groups are built as the project builds form sections, each a `fieldset`, one title placement per page. A group of the right zone answers one question; a field that depends on another stays in its group.
- Container: that of the record's detail page. The right zone has a fixed width (320-400px), the main zone takes the rest.
- Two zones appear by the width of the content area (`@container`), never of the window; a shared row folds by the width of its zone. Below the threshold one column: main zone, right zone, actions. The DOM holds that order.
- Actions: a bar pinned to the bottom of the canvas, outside the scroll, aligned to the page container, the primary action last.
- The right zone stays pinned while the main zone scrolls, only while it fits the visible height.
- A message about the whole form spans both zones, above them.
