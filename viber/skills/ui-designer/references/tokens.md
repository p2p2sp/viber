# Token architecture: primitive, semantic, component

For projects building their own system; an existing project token set wins.

## Three layers

Each layer references only the layer directly below it.

- **Primitive** - raw values with no meaning: `--color-blue-600`, `--space-4`.
- **Semantic** - purpose aliases: `--color-primary`, `--color-muted-foreground`. Change with the theme.
- **Component** - per-component tuning: `--button-bg`, `--card-padding`.

## Consumption

- Components consume component or semantic tokens, never primitives.
- Once a token system exists, no raw hex or px value belongs in component code.

## Dark mode mechanism

Dark mode overrides ONLY the semantic layer. Primitives never change, component tokens inherit the swap. Values of a dark surface -> color.md.

## Pairing and naming

- Every surface token ships with its foreground partner (`--card` + `--card-foreground`): contrast is decided once, at the token level.
- Name by role, never by hue: `--color-destructive`, not `--color-red`.
- Convention: `--{category}-{item}-{variant}-{state}`, e.g. `--color-primary-hover`, `--button-bg-hover`; same ordering across the set.

## Derived scales

- Derive the radius scale from one base token: `md` = base, `sm` = base minus a fixed step, `lg` = base plus a fixed step.
- Define z-index once as named tiers, never a scattered `9999`: content tiers first (base, raised, overlay-within-content), then `dropdown < sticky < modal < popover < tooltip`. The order is the contract, the numbers are the project's.
