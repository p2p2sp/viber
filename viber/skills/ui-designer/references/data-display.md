# Data display - dashboards, tables, KPI tiles, charts

A dashboard is a work tool: data readability outranks branding, in chart colors too.

## Dashboard layout

- Never wrap each chart or section in its own frame: separate with section-header typography and white space.
- ONE pattern for all section headers and ONE for all chart legends.

## Tables and lists

- Tables are the primary work surface of most dashboards: invest here before any chrome.
- Every data table has column sorting and filtering, plus a search box once the list outgrows one screen. Keep the active filter/sort visible.
- Right-align numeric columns on tabular figures (`font-variant-numeric: tabular-nums`).
- Bulk actions: a leading checkbox column, and a bar (delete, export, move, assign) that appears ONLY once a row is selected, with the selected count and a clear-selection control.
- Per-row and per-card actions collapse into a trailing overflow (triple-dot) menu, never a row of visible buttons.
- Long tables: sticky header row plus pagination or virtualized scroll, never thousands of DOM rows.
- Object/list cards: key metric right-aligned, date centered, actions in the trailing overflow menu.

## KPI stat tiles

- Never show the same metric in two places on one dashboard.
- A compact card grid (e.g. two columns) so top values compare at a glance.
- Label small and muted, value ~2x and bold, never the inverse (number formatting -> typography.md "Data display").
- Trend delta: label-sized, immediately right of the value, semantic color (green + up-arrow when good, red/pink when bad).
- Identical anatomy across a tile row: the same elements in the same positions (e.g. label top-left, icon chip top-right, value below, sparkline at the bottom). Icon chips and sparklines are optional, consistency is not.
- Sparkline color encodes the trend: green fill = good, red-pink fill = bad.
- Offer a toggle that splits aggregate charts into per-object series (per link, per campaign).
- Extra density only where it aids reading: shaded map regions, doughnut breakdowns.

## Color through data

- Chrome stays neutral: black/white/gray, or deep muted greens/navies for dark analytics themes.
- Charts and micro-charts are the ONLY carriers of saturated color: none on buttons and icons, bar the primary action.
- Red/green only for system states and trend semantics.

## Chart construction

- Never round bar/column tops: the height becomes hard to read against the axis.
- A bar/column value axis starts at zero.
- Ship visible axes, subtle gridlines, a legend, numeric value labels (or an accessible on-hover tooltip), and a date-range selector for any time series.
- Never encode a series by color alone: add direct labels, patterns or shapes.
- Pie/donut charts cap at 5 categories, beyond that a horizontal bar chart. Sort bars descending by value unless the axis is ordinal or time-based.
- Every chart has a non-visual alternative: a data-table view, or a one-sentence summary of the key insight.
