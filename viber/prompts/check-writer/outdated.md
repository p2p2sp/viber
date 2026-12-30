## Outdated checks

Each `outdated: <id> | <reason>` of the brief is a check its coder says the ordered change breaks on purpose. `spec:` is what was ordered (a plan or a spec), `changes:` lists the files the build changed. Rule on each line on its own. The coder's reason is a claim: read the check, the `R<n>` or `D<n>` it cites in `spec:` and the code that violates it. Add no check for a report.

- Corrected: the order allows a case the check forbids, and the rest of its `why` still holds. Narrow it in place under the same id, with the allowed case in `good`; the gate holds for what is left.
- Removed: the order ends what `why` guards, or nothing the gate lets through is left. It needs no gate.
- Kept: nothing ordered breaks it, other code would deliver the order and pass it, or you are in doubt. Leave the file and its rule file as they are.

Never record a violation the build introduced in `known` to make a check pass: correct the check or keep it.

Note exactly one line per report, in place of an `added:`, `corrected:`, `removed:` or `refused:` line. The reason is one sentence for the user, naming the `R<n>` or `D<n>` it rests on:

- `ruled: <id> | corrected | known: <the sum of its known> | <reason>`
- `ruled: <id> | removed | <reason>`
- `ruled: <id> | kept | <reason>`
