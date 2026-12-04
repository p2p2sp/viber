# Outcome: Thin CLAUDE.md rules

## Summary

Delivered: R1 to R21, all 7 tasks done and the tests PASS. The Fact test of the node reference admits only what neither the code nor the tests show, and a coupling passes only when no test guards it (R1, R2). Both Never sections gain the two new entries, and root Contents item 5 is reworded (R3 to R5). `memory-editor` reports a root sentence the new entries forbid as `claude: remove:` (R6), judges a coupling by a repository-wide Grep and by whether a test would fail (R7 to R10), and in `update` and `rewrite` takes a new fact only from a `spec.md`, an `outcome.md` or an ADR record (R11, R12). The node and section budget is 3000 bytes and the chain budget 8000 (R13 to R16). The growth limit per build is 300 bytes, with its statements and tests changed (R17 to R19). `memory-writer` cuts a sentence about a coupling the build guarded with a test (R20) and suggests a root sentence only when it passes the Fact test (R21).
Not delivered: none
Spec drift: none
Next: nothing is held or failing. One inconsistency was left on purpose in T4: the `Proof` section of `memory-editor` still names the code as proof of a line, while R11 lets the code only disprove a line in `update` and `rewrite`. A line the code alone shows can still be read as proven there, so a later run may tighten `Proof`.

## Tasks

- T1 - Admit to a node only what neither code nor tests show: done b35754a
- T2 - Forbid in the root what the code or the tests show: done 8e3c4af
- T3 - Judge a coupling by the test that guards it: done f834ba7
- T4 - Limit the sources of a new fact in update and rewrite: done ca8a869
- T5 - Halve the node and chain budgets to 3000 and 8000 bytes: done fe8621c
- T6 - Halve the memory growth limit to 300 bytes a build: done ec01086
- T7 - Suggest a root sentence only when it passes the Fact test: done 31d63d5
