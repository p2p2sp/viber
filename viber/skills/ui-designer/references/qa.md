# QA - before a surface ships

- **Contrast**: the skill's contrast script passes for every text/background and component/background pair, in every theme the surface ships.
- **States inventory**: hover, focus, disabled, loading, empty, error - all present?
- **Browser surfaces**: selection, caret, scrollbars and underline offset themed from the palette (-> states.md)?
- **Coverage**: every requirement of the brief is present and findable within seconds.
- **Detail rule**: if a detail is too small or too faint to notice, delete it instead of keeping it faint.
- **Template test** (new surfaces only): would this exact palette + type + hero combination ship for any similar brief? If yes, it is a default, not a decision - revise the generic part (distinctiveness.md).
- **Bounded passes**: verify in batches, not an open loop - build fully, inspect once (desktop and mobile together), fix everything found in one batch, confirm with at most one more round, then stop polishing. Open-ended self-QA burns effort without improving the result.
- **Screenshot QA** (new Persuade/Experience surfaces only): render the built page and take full-page desktop and mobile screenshots with whatever the host project offers; no way to render -> note the gap and run the same checks on the code instead. On the image: skeleton test (would this section sequence ship for any similar product?), domain-artifact test (point at 3 places showing the product's world, not the template's), signature recurrence (3+ placements), and "would I remember this page tomorrow?". Run the squint test on the screenshot itself, not rhetorically - a full-page screenshot also exposes content hidden by initial `opacity: 0` (-> motion-patterns.md "Scroll-reveal budget"). Stays inside the bounded-passes discipline above.
