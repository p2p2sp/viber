## UI

The project's look sets the values: its components, tokens and design system, then its nearest similar screen, and what binds of a mockup handed to you, override those below.

- Every control has a visible hover, focus and disabled state; every async view has a loading, an empty and an error state.
- Contrast: text 4.5:1, large text and the borders of controls 3:1, in every theme.
- Color is never the only signal. A control with only an icon has an accessible name.
- Touch targets: at least 24px on the web, 44-48px where a finger taps.
- A failed submit keeps what the user typed; the error stands by its field and says how to fix it.
- Motion: only `transform` and `opacity`, under 300ms, `prefers-reduced-motion` handled.
