# Cards, depth and elevation

## Depth and elevation
- Give shadows a positive Y offset, never X:0 Y:0 - a symmetric halo exists under no real light source.
- On colored backgrounds, tint the shadow with the background hue (darken + desaturate the background color) - pure black or neutral gray reads muddy.

```
BAD:  box-shadow: 0 0 48px #9F9F9F;     /* symmetric halo, neutral gray */
GOOD: box-shadow: 0 12px 48px #CFC9DD;  /* Y offset, hue-shifted toward lavender bg */
```

- Default recipe: soft, fitted shadows - large blur (~48px), Y offset 12-19px, subtle background-tinted color.
- Separate borderless cards via subtle background contrast (white card on very light gray) plus a near-invisible shadow. Avoid heavy borders and separator lines - they are visual noise.
- Hard shadows / neo-brutalism only as a deliberate style choice, limited to interactive elements - never as the default separation method.
- Separate fixed nav from scrolling content with a 1px top border or an ultra-soft shadow.
- Keep one light source: audit all shadows on a surface for a single consistent direction - mixed offsets read as broken physics.
- Glass surfaces need three layers to read as material: backdrop blur + a 1px light inner border (e.g. rgba(255,255,255,0.1)) + an inset top highlight (`inset 0 1px 0 rgba(255,255,255,0.1)`). Blur alone reads cheap. Provide a solid fallback under `prefers-reduced-transparency`, and treat glass as an accent, never the default surface.
- Nested rounded elements stay concentric: inner radius = outer radius minus the padding between them. Equal radii on nested corners read as a mistake.

## Card anatomy
- Give every card 3-4 explicit hierarchy tiers: T1 primary value (largest, boldest, darkest) -> T2 title (medium, bold) -> T3 metadata (small, gray, icon-led) -> T4 supporting block. Eight rows at one size/weight = zero hierarchy.
- Label/value treatment (mute the label, amplify the value) and number formatting -> typography.md "Data display". The number must land first at a glance.
- Kill label:value rows - encode meaning with icons: pin = location, bed = bedrooms. Icon + value beats "Location: Warsaw".
- Render status/type as colored pill badges, not plain text.
- Group metadata into one compact horizontal stats row (icon + value clusters), not a stacked list.
- Humanize person data: avatar next to the name, never a bare text row.
