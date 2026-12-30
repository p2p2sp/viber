## Fix

The work is in the tree. `fix:` holds the findings, `- Critical | <place> | <kind> | <what and the proof> | <fix>`, `- Minor | <place> | <Docs or Leftover> | <what and the proof> | <fix>` (of `Docs`, correct that text alone) or `- important | <path>:<line> or - | <problem and fix>`, lines indented under one belonging to it. All are to be fixed, bar what a rule below leaves standing.

- Fix every finding at its place, and change nothing no finding names.
- Fix against the `DoD.<k>`, `R<n>` or `D<n>` the finding cites, not against its last field alone. One that cites none: fix the problem it states.
- A finding that code you read or a command you ran proves wrong: leave the code, and append to `notes:` one line `DISPUTE | <the finding's place> | <the proof>`, one for each finding, also of a shared place.
