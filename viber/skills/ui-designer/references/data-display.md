# Data display - dashboards, tables, KPI tiles, charts

## Work tool first

- A dashboard is a work tool: users come to read data, not admire branding. Every pixel of chrome competes with data.
- Branding yields to data readability: charts need not use brand colors if that hurts interpretation.

## Dashboard layout

- Do not widgetize everything: never wrap each chart/section in its own frame. Separate with section-header typography and white space instead.
- Reuse ONE pattern for all section headers and ONE for all chart legends - repeated anatomy makes the interface learnable.

## Tables and lists

- Tables are the primary work surface of most dashboards - invest here before any chrome. Users come to scan, sort, and act on rows, not to admire the frame.
- Every data table needs column sorting and filtering; add a search box once the list outgrows one screen. Keep the active filter/sort visible so users know why rows are missing.
- Right-align numeric columns on tabular figures so digits line up for down-column comparison (label/value treatment -> typography.md "Data display").
- Bulk actions are contextual: a leading checkbox column, and a bulk-action bar (delete, export, move, assign) that appears ONLY after at least one row is selected - never a standing button per row. Show the selected-count and a clear-selection control in that bar.
- Collapse per-row and per-card actions into a trailing overflow (triple-dot) menu, never a row of visible buttons.
- Long tables: sticky header row plus pagination or virtualized scroll - never render thousands of DOM rows at once.
- Object/list cards: key metric right-aligned, date centered, actions in the trailing overflow menu.

## KPI stat tiles

- Never show the same metric in two places on one dashboard. One number, one home.
- Use a compact card grid (e.g. two-column KPI layout) so top values compare at a glance.
- Label/value sizing and number formatting -> typography.md "Data display" (label small and muted, value ~2x and bold; never the inverse).
- Trend delta: label-sized, immediately right of the value, semantic color (green + up-arrow when good, red/pink when bad). It must never compete in size with the value.
- Identical anatomy across a tile row: the same element set in the same positions on every tile (e.g. label top-left, icon chip top-right, big value below, sparkline at the bottom). Icon chips and sparklines are optional; cross-tile consistency is not.
- Sparkline color encodes trend semantics: green fill = rising/good, red-pink fill = declining/bad. The chart reads as a health signal before the number is read.
- Offer a toggle-to-split control that breaks aggregate charts into per-object series (per link, per campaign) for direct comparison.
- Add contextual density only where it aids reading: shaded regions on maps, doughnut breakdowns - richness signals a premium tool, on top of neutral chrome, never instead of it.

## Color through data

- Chrome stays neutral: black/white/gray, or deep muted greens/navies for dark analytics themes that reduce eye fatigue in long sessions.
- Charts and micro-charts are the ONLY carriers of saturated color. Strip bright accents from buttons and icons - a limited palette lets users ignore chrome and lock onto the anomaly or trend.
- Red/green strictly reserved for system states (error/success) and trend semantics - never decorative.

## Chart construction

- Never round bar/column tops - rounded caps detach the fill from its value and make the height hard to read against the Y axis. Flat tops meet the gridline exactly.
- Start a bar/column value axis at zero; a truncated axis exaggerates differences and misreads magnitude.
- Ship the reading furniture: visible axes, subtle gridlines, a legend, numeric value labels (or an accessible on-hover tooltip), and a date-range selector for any time series.
- Never encode a series by color alone - add direct labels, patterns, or shapes so colorblind users can still separate series (-> accessibility.md "Never color alone").
- Pie/donut charts cap at 5 categories - beyond that, slices become visually indistinguishable; switch to a horizontal bar chart instead. Sort bar/column charts descending by value unless the axis is inherently ordinal or time-based.
- Ship a non-visual alternative alongside every chart: a data-table view of the underlying values, or a one-sentence text summary of the key insight, so screen reader users get the finding without parsing the visual.
