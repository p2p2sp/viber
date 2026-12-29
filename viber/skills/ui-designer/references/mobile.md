# Mobile UI patterns

## Bottom navigation: destinations

- 3-5 top-level destinations: fewer do not justify a bar, more shrink the targets.
- Only core, frequent destinations: home, search, create-CTA, notifications, profile. Never help, logout, privacy/terms, back buttons or logos: those go to a menu or settings screen.
- Keep the platform convention (Tab Bar on iOS, Navigation Bar on Android).

## Bottom navigation: anatomy and states

- At a 375px viewport: bar 64px tall, 24px icons, 12px labels (never below 11px), 8px padding-top, 4px padding-bottom.
- Labels: short, single line, never wrapped. Omit only for a highly tech-savvy audience.
- Active state = at least 2 simultaneous changes: color + filled icon, or color + bold label.
- Neutral bar palette with one accent for the active item, one icon style for all tabs. Inactive icons still need 3:1 contrast.
- Primary action (add/create/buy): a 56px raised circle with a 24px icon in the accent color, centered in the bar.
- Separate the bar from scrolling content with exactly one of: a 1px top border, a background difference, a subtle top shadow.
- Never cover the home-indicator safe area (bottom ~34pt on iOS): the bar sits above it.
- Tap feedback: a sliding active indicator, radial + opacity tap feedback (timing -> motion.md).

## Touch targets

- iOS ≥ 44×44 pt, Android ≥ 48×48 dp, with at least 8dp between targets. The tappable zone counts, not the visual size: a 24px icon gets an expanded hit area.
- Size the most-used controls generously.

## Thumb zone

- Primary actions sit in the bottom reachable area, never at the top of the screen.

## Gestures over chrome

- Native swipe instead of prev/next arrows for carousels and paged content, with a dot/position indicator. Keep a visible control only for discoverability (a first-run hint) or for pointer/accessibility users.

## Mobile flows

- 3-5 screens per flow, one concept or decision per screen.
- Auto-save at every step; after an interruption (call, app switch) return the user exactly where they left off.
- Every non-essential step has a visible Skip / "Later".

## Spacing rhythm

- 16px between stacked blocks and form fields, 12px for tight intra-component gaps, 32px before the primary CTA.
