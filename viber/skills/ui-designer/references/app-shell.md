# App shell - navigation, sidebar, account

## Navigation structure

- Separate global navigation (main menu) visually and spatially from local controls (filters, toolbars scoped to one section) - mixing them hides the app's structure.
- Omit global nav on secondary full-workspace screens (e.g. map view) to maximize working area.
- Keep search and key functions in predictable global positions (top/center), fixed across screens.
- No oversized top bars with logo + greeting ("Welcome back, Anna!") added to "balance" the layout - they detach functionality and shrink the workspace that IS the product.

## Sidebar

- Sidebar: left-aligned labels, dense professional spacing, navigation only (e.g. Dashboard, Analytics).
- Low-frequency items - Settings, Billing, Teams, Custom Domains, Logout - never in main nav; consolidate them into the account-card popover or a settings screen.

## Account and identity

- Replace gradient initial-circles (default AI-generator output) with account cards: avatar + name + secondary line.
- Clicking the account card opens a popover holding settings, billing, and logout.
