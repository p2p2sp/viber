# Page, drawer, modal or popover

- Ask in order; the first "yes" decides:
  1. Must the user stop: irreversible or high-impact action, loss of work, input a started process cannot continue without (log in to save)? -> modal.
  2. A pick, a one-field edit or 1-3 sentences tied to one element? -> popover.
  3. Create or edit of a main record? -> page, whatever the form's size.
  4. More than one step or group of fields, repeated rows, a builder, a matrix, a grid, a rich text editor, full width, scroll, or worth a link (URL, back, refresh)? -> page.
  5. Otherwise: a create or edit form of a record, or a form needing nothing from the page -> compact modal; a sub-task done while reading this screen (row detail, filters, comments, history, help, a form that edits no record, filled from the data behind it) -> drawer.
- Main record: one the user works on for its own sake. It is no part of another record (a line, a comment, an address: gone with its parent), no dictionary value (a tag, a status, a category: a name and its look, picked in other records' fields), and it has, or gets with this change, a list and a link of its own.
- A main record created inside another task (a missing contact while a ticket is filled) may open a compact modal with its required fields only, beside the page, never instead of it.
- A non-blocking surface wins every tie, bar a create form: there the page wins. A task repeated many times a session gets inline edit or expansion - neither modal nor page.
- Create and edit of one entity share one surface, picked once by the order above for the larger form (create, unless edit holds more); a surface the app already uses for one of them binds the other, bar a main record: both go to the page. Same form, fields, order and actions, prefilled on edit. An inline or popover edit of one field may sit beside it, never replace it.
- Modal - short and direct. Never for field errors, announcements, onboarding, promotion, a decision needing data behind it, inside a checkout, auto-triggered, or nested. Steps inside a modal mean it is a page. Overused confirms breed click-through: for a reversible action prefer Undo (-> states.md "Optimistic UI").
  - Destructive confirm: restate the exact consequence, put the verb in the button ("Delete account", not "OK"), default focus on the safe option, dismissive action left / affirmative right, and require typing a token (DELETE) for the most dangerous.
- Drawer, overlay (scrim, focus trap) - the page may be covered and the task is one step.
- Drawer, push (no scrim, page stays live) - the user reads or acts on the page during the task, or returns to the panel often. It gets no dialog role: add Esc and focus handling by hand.
- A drawer opens on the right, beside its trigger: a list row or a button in the right half. Never from a button on the left: the user clicks one side and the surface jumps out on the other. Move the button to the right end of the list or page header; one that cannot move -> page, or compact modal by the order above (filters: popover). Never a left drawer instead: navigation lives there.
- Drawer never holds mandatory content or desktop primary navigation. One that grows to cover the page is a page.
- Popover - opens on click, sized to its content, no scroll, never nested. Never a warning, a destructive decision, required or legal text: it is missed or dismissed by accident. Plain text naming a control is a tooltip; a tooltip holds no control and nothing essential.
- Mobile - popover and short drawer become a bottom sheet, a long drawer a full-screen page, a confirm stays a dialog. A bottom sheet holds short interactions only (a swipe dismisses it), never a high-priority decision.
- Keyboard/focus contract: a modal or overlay drawer traps focus inside, autofocuses its first meaningful control, closes on Esc, and returns focus to the trigger element on close. A menu or popover opens on Enter/Space, navigates its items with arrow keys, and closes on Esc.
- A modal or drawer with unsaved input never closes silently on Esc or scrim click: ask "Discard changes?".
- Modal scrim: 40-60% black over the page - lighter fails to isolate the dialog from the background, darker reads as a full screen change rather than a layer on top.
