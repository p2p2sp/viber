# Color: four layers

Apply in order: (1) neutral foundation + elevation, (2) accent scale + states, (3) semantic colors, (4) OKLCH theming. Never a 60-30-10 split for product UI: aim for ~90% neutral / 8% structure / 2% accent.

## Layer 1 - Neutral foundation

At least four background layers, two stroke types (soft light-mode border, brighter dark-mode edge) and three text-contrast levels. One gray family: never mix warm and cool grays, tint every neutral with the same hue.

Light mode, canvas and elevation:

- Reserve pure white for lifted surfaces (cards, popovers); give the canvas a subtle tint (~98-99% white).
- Large chrome (sidebars, frames): a faint structural tint (~2%), not high contrast.
- Card borders: soft stroke (~85% white), no hard dark outlines.

Light mode, text as offset from pure black:

- Headings ~11% white, body 15-20%, metadata / labels 30-40%, each still clearing 4.5:1.
- On a colored surface, tint secondary text from that hue or from the foreground, never neutral gray.

Button hierarchy:

- Primary: solid black or brand, the conversion action.
- Secondary: 90-95% white.
- Ghost / tertiary: transparent, borderless, contextual actions.

## Dark mode - physiology, not inversion

- Never a pure #000000 canvas or pure #FFFFFF text: off-black surfaces and dimmed off-white text.
- Luminance steps between background layers widen to 4-6%: a 2% step that reads in light mode vanishes in the dark.
- Higher elevation = lighter surface: background lowest, card 4-6% lighter, popover/modal highest.
- Shadows stop reading as depth: brighten the border above its surface so the edge defines the component.
- Dimming has a floor: body text clears 4.5:1 against its own dark surface, and structural strokes stay visible on a mid-brightness laptop screen. Near-black canvas + mid-gray text + 5%-white borders is the generated dark mode.
- Run the contrast check separately on the dark tokens: light-mode results never carry over.

## Layer 2 - Accent scale and interactive states

- The accent is a scarce functional signal, only where interaction is required, never a surface fill: the single element that pops on a squint test. Never brand color on icons, headings, input borders AND buttons at once.
- One accent per surface, locked page-wide, saturation below ~80% by default.
- Text is black/white/gray; color in text only for links and semantic states.
- Brand color is a 100-900 scale, each state its own step:
  - Default action: 500 or 600 in light; 300 or 400 in dark.
  - Hover: 700 in light; 400 or 500 (brighter / more saturated) in dark.
  - Inline links: 400 or 500 in light; 300 or 400 in dark; take the first step that clears 4.5:1.
- Never carry the light-mode 500 over to dark: mid weights read muddy.

## Layer 3 - Semantic and data colors

- Error / warning / success outrank brand absolutely: even a monochrome system shows a hard red for a failed state. Red/green only for error, success, destructive and trend semantics, never decorative.
- Categorical data palette in OKLCH, not RGB/HSL: hold L and C constant, step Hue by 25-30 degrees, so no category falsely dominates.
- Saturated color goes to the data, not the chrome: mute app chrome (desaturated navies/greens).

## Layer 4 - OKLCH theming

- Turn a neutral surface into a colored one with a fixed transform, then vary only Hue per brand: Lightness - 0.03, Chroma + 0.02.
- The transform keeps the perceived hierarchy, not the WCAG ratios: equal OKLCH lightness is not equal relative luminance. Measure every pair again for each brand hue.
