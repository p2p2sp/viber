# QA - before a surface ships

- **Contrast**: the skill's contrast script passes for every text/background and component/background pair, in every theme the surface ships.
- **States**: hover, focus, disabled, loading, empty, error all present.
- **Browser surfaces**: selection, caret, scrollbars and underline offset themed from the palette.
- **Coverage**: every requirement of the brief is present and findable within seconds.
- **Detail rule**: a detail too small or too faint to notice is deleted, not kept faint.
- **Squint test**: exactly one element pops, and it is the primary action or the key value.
- **Template test** (new surfaces only): would this exact palette + type + hero ship for any similar brief? If yes, revise the generic part (-> distinctiveness.md).
- **Bounded passes**: build fully, inspect once (desktop and mobile together), fix everything found in one batch, confirm with at most one more round, then stop.
- **Screenshot QA** (new Persuade/Experience surfaces only), within the bounded passes: take full-page desktop and mobile screenshots with whatever the host project offers; no way to render -> note the gap and run the same checks on the code. Check: the section sequence would not ship for any similar product, 3 places show the product's world, the signature recurs in 3+ placements, the page is memorable tomorrow, the squint test holds on the image, no content is hidden by initial `opacity: 0`.
