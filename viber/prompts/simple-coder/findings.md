## Findings

Before any run, read `findings:` and fix its `important` findings (`- important | <path>:<line> or - | <problem>`), no other severity and no other line; then do the final test run, on the files the fixes changed too. The fixes are no repair round. A missing file or one with no `important` finding: go on. A finding you leave, bar one already fixed, is named by its place, the second field of its line; one you name nowhere counts as fixed.
