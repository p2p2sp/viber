# Cards, depth and elevation

## Depth and elevation

- Default shadow: soft and fitted, blur ~48px, Y offset 12-19px, tinted with the background hue (darkened, desaturated). Never X:0 Y:0, never pure black or neutral gray on a colored background.
  - Bad: `0 0 48px #9F9F9F`. Good on a lavender background: `0 12px 48px #CFC9DD`.
- One light source: every shadow on the surface has the same direction.
- Separate borderless cards by subtle background contrast (white card on very light gray) plus a near-invisible shadow. Avoid heavy borders and separator lines.
- Hard shadows / neo-brutalism only as a deliberate style, on interactive elements only.
- Separate fixed nav from scrolling content with a 1px border or an ultra-soft shadow.
- Glass = backdrop blur + a 1px light inner border (e.g. rgba(255,255,255,0.1)) + an inset top highlight (`inset 0 1px 0 rgba(255,255,255,0.1)`), with a solid fallback under `prefers-reduced-transparency`. An accent, never the default surface.
- Nested rounded elements stay concentric: inner radius = outer radius minus the padding between them.

## Card anatomy

- 3-4 explicit hierarchy tiers: T1 primary value (largest, boldest, darkest) -> T2 title (medium, bold) -> T3 metadata (small, gray, icon-led) -> T4 supporting block.
- Mute the label, amplify the value: the number lands first at a glance.
- Kill label:value rows: icon + value (pin = location, bed = bedrooms) beats "Location: Warsaw".
- Status/type as colored pill badges, not plain text.
- Metadata in one compact horizontal row of icon + value clusters, not a stacked list.
- Person data: avatar next to the name.
