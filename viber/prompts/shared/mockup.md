## Mockup

Read the mockup before you build or change what a user sees, its opening `<!-- viber:notes` comment first when it has one.

- Every element of it without `data-mock` binds the structure, order, texts, states, interactions, layout, proportions and visual hierarchy of what you build (layout: placement and alignment; proportions: relative sizes and spacing; visual hierarchy: which element is primary, secondary or muted).
- Reach them with the project's own components and tokens, a mockup value only where the project has no counterpart; its exact sizes and colours bind nothing. Never copy the mockup's markup or CSS.
- A `Keep:` item of the notes binds as shown, values included; a `Free:` item binds nothing.
- On a conflict what was ordered wins, then the notes, then the markup.
