Invoke the viber:spec-implementor skill to implement this plan.

# pr-facts.sh with the branching rules (phase P3)

Spec: docs/_specs/2026-12-04-14-38-16_pr-facts-branching-rules/spec.md
Plan: /Users/dario/.claude-p2p2/plans/zesty-meandering-wreath-of-6a55791e-dd2e-46e7-81fd-393ff8320418.md

## Order

- Wave 1: T1, T7
- Wave 2: T2
- Wave 3: T3
- Wave 4: T4
- Wave 5: T5
- Wave 6: T6

## Tasks

### T1 - Take TARGET from the branch's matching type in pr-facts.sh
Delivers: On a branch that matches a type of the `branching:` group, `pr-facts.sh` called without `--target` prints that type's target and no question about the target.
Covers: R1, R2, R4, R5, R16, D9
Files: viber/scripts/pr-facts.sh, +viber/scripts/pr-branch.ts, +viber/scripts/lib/pr-branch.ts, viber/CLAUDE.md, +tests/scripts/pr-facts.test.ts, +tests/scripts/lib/pr-branch.test.ts
Blocked-by: none
TDD: required
Tests: composite
Seam: viber/scripts/pr-facts.sh | tests/scripts/pr-facts.test.ts, tests/scripts/lib/pr-branch.test.ts
Model: sonnet
DoD:
- In a temporary repository whose `.claude/viber.yml` holds one complete type, on a branch starting with the literal prefix of that type's `name`, with the type's `target` resolving to a ref and commits ahead of it, `pr-facts.sh` run with no `--target` and a substituted `gh` prints `STATUS=ready`, `TARGET=` with the type's `target`, the `COMMIT=` lines ahead of it, and neither `ASK=target` nor a `RERUN=` line (R1, R4).
- In that block `CLOSES=yes` when the type's `target` equals `DEFAULT` and `CLOSES=no` when it is another branch (R5).
- With two complete types whose literal prefixes both match the branch, `TARGET=` is the `target` of the type with the longer prefix (R2).
- The matching in `viber/scripts/lib/pr-branch.ts`, called directly, returns no type for a `name` with no literal text before its first `{`, whatever the branch (R2).
- The `Contract:` header of `viber/scripts/pr-facts.sh` names `.claude/viber.yml` and the `node` part in its `file` entry and states the rule of R4 in its `TARGET` and `ASK` entries of `stdout`; the section `## Cross-skill code` of `viber/CLAUDE.md` names the new importer of `branchingRules` (R16).
Verify: node --test tests/scripts/pr-facts.test.ts tests/scripts/lib/pr-branch.test.ts => every test passes, among them the ones on TARGET from the type, CLOSES, the longest prefix and the pattern with no literal prefix

### T2 - Skip an incomplete type when matching the branch
Delivers: A type lacking `base`, `name` or `target` no longer gives the target: the branch falls to a complete type with a shorter prefix, or to none.
Covers: R3, D3
Files: viber/scripts/lib/pr-branch.ts, tests/scripts/lib/pr-branch.test.ts, tests/scripts/pr-facts.test.ts
Blocked-by: T1
TDD: required
Tests: composite
Seam: viber/scripts/pr-facts.sh | tests/scripts/pr-facts.test.ts, tests/scripts/lib/pr-branch.test.ts
Model: sonnet
DoD:
- With two types whose literal prefixes both match the branch, the longer one lacking `base` and the shorter one complete, `pr-facts.sh` with no `--target` prints `TARGET=` with the `target` of the shorter, complete type and no `ASK=target` (R3).
- With one matching type that lacks `base` and no other match, `pr-facts.sh` with no `--target` prints `TARGET=` empty, `CLOSES=` empty, `ASK=target` and the `RERUN=` line (R3).
- The matching in `viber/scripts/lib/pr-branch.ts`, called directly, returns no type when the only type whose prefix matches lacks `base`, lacks `target`, or lacks `name` (R3, D3).
Verify: node --test tests/scripts/pr-facts.test.ts tests/scripts/lib/pr-branch.test.ts => every test passes, among them the ones on the incomplete type at both layers

### T3 - Join the open issue number of the branch name to ISSUE
Delivers: A number standing in the branch name at the place of `{issue}` leads the `ISSUE=` list of `pr-facts.sh` when its issue is open, and the title and the footers follow it.
Covers: R6, R8, R9, R10, R12, R13, R16, D1, D4, D5, D7
Files: viber/scripts/pr-facts.sh, viber/scripts/pr-branch.ts, viber/scripts/lib/pr-branch.ts, tests/scripts/pr-facts.test.ts, tests/scripts/lib/pr-branch.test.ts
Blocked-by: T1
TDD: required
Tests: composite
Seam: viber/scripts/pr-facts.sh | tests/scripts/pr-facts.test.ts, tests/scripts/lib/pr-branch.test.ts
Model: sonnet
DoD:
- On a branch whose whole name matches the `name` of its matched type with digits at the place of `{issue}`, with no `Resolves` footer in the listed commits and a substituted `gh` answering that issue as open, `pr-facts.sh` prints one `ISSUE=` line with that number, `ISSUE_TITLE=` with its title, `TITLE=[<n>] <title>` and one `FOOTER=` line for it, `Closes #<n>` when `CLOSES=yes` and `Refs #<n>` when `CLOSES=no` (R8, R10, R13).
- When the substituted `gh` answers that issue as closed, as not existing, or fails the call, the block holds no `ISSUE=` line for the number of the branch name, the exit code is 0 and stderr is empty (R10).
- With an open issue number in the branch name and `Resolves` footers naming other numbers, one of them lower, the `ISSUE=` lines are the number of the branch name first and then the footer numbers ascending; `ISSUE_TITLE=` and `TITLE=` come from the first `ISSUE=` and the `FOOTER=` lines stand in the same order (R12, R13).
- The reading of the number in `viber/scripts/lib/pr-branch.ts`, called directly, returns the number for a `name` with `{issue}` before `{slug}` and for one with `{issue}` after `{slug}`, and returns none when the whole branch name does not match the pattern of R9 (R9, D4).
- With `--target` given on a branch matching a type whose `target` is another branch, `TARGET=` is the `--target` value, `CLOSES=` follows it, and the open issue number of the branch name stands first in the `ISSUE=` list (R6, D1).
- The `Contract:` header of `viber/scripts/pr-facts.sh` names the state lookup of R10 in its `gh` entry and states the source and the order of R8 and R12 in its `ISSUE` entry of `stdout` (R16).
Verify: node --test tests/scripts/pr-facts.test.ts tests/scripts/lib/pr-branch.test.ts => every test passes, among them the ones on the number from the branch name, the open-state check, the order of ISSUE and `--target` over the type

### T4 - Keep a branch number found in a Resolves footer unchecked
Delivers: A number of the branch name that a `Resolves` footer of the listed commits already names stays on the `ISSUE=` list at the first place, once, whatever the state of its issue.
Covers: R11, R12, D6
Files: viber/scripts/pr-facts.sh, tests/scripts/pr-facts.test.ts
Blocked-by: T3
TDD: required
Tests: composite
Seam: viber/scripts/pr-facts.sh | tests/scripts/pr-facts.test.ts
Model: sonnet
DoD:
- With the number of the branch name also named by a `Resolves` footer of a listed commit, beside a footer naming a lower number, and a substituted `gh` answering the state of that issue as closed, `pr-facts.sh` prints the number of the branch name as the first `ISSUE=` line, exactly once, then the other footer numbers ascending, with the `FOOTER=` lines in the same order (R11, R12).
- In that run the substituted `gh` receives no `issue view` call asking for the state of that number (R11).
Verify: node --test tests/scripts/pr-facts.test.ts => every test passes, among them the one on a branch number standing in a Resolves footer

### T5 - Ask for the target when the type's target resolves to no ref
Delivers: A matched type whose `target` names no ref makes `pr-facts.sh` ask for the target as with no match, and the number of the branch name still joins.
Covers: R7, R16, D2
Files: viber/scripts/pr-facts.sh, tests/scripts/pr-facts.test.ts
Blocked-by: T1, T3
TDD: required
Tests: composite
Seam: viber/scripts/pr-facts.sh | tests/scripts/pr-facts.test.ts
Model: sonnet
DoD:
- On a branch matching a complete type whose `target` resolves to no ref by the rule of R7, `pr-facts.sh` with no `--target` prints `STATUS=ready`, `TARGET=` empty, `CLOSES=` empty, no `COMMIT=` line, `ASK=target` and the `RERUN=` line (R7, D2).
- In that run an open issue number standing in the branch name is printed as an `ISSUE=` line with its `FOOTER=Refs #<n>` line (R7).
- The `TARGET` entry in the `stdout` part of the `Contract:` header of `viber/scripts/pr-facts.sh` states that a type's `target` resolving to no ref leaves `TARGET` empty (R16).
Verify: node --test tests/scripts/pr-facts.test.ts => every test passes, among them the one on a type's target resolving to no ref

### T6 - Print today's block when no type matches or node fails
Delivers: With no matching type, no `branching:` group, no `node` or a failing `node` part, `pr-facts.sh` prints the block it prints today, with no message.
Covers: R14, R15, D8
Files: viber/scripts/pr-facts.sh, viber/scripts/pr-branch.ts, tests/scripts/pr-facts.test.ts
Blocked-by: T1, T3
TDD: required
Tests: composite
Seam: viber/scripts/pr-facts.sh | tests/scripts/pr-facts.test.ts
Model: sonnet
DoD:
- Run with no `--target` on a `PATH` holding `sh`, `git` and the substituted `gh` but no `node`, in a repository whose group holds a complete type matching the branch and whose branch name carries the number of an open issue, `pr-facts.sh` exits 0 with empty stderr and prints `TARGET=` empty, `CLOSES=` empty, `ASK=target`, the `RERUN=` line and no `ISSUE=` line for the number of the branch name (R14).
- The same block, exit code and empty stderr come out when a substituted `node` writes to stderr and exits non-zero, as a `node` older than 22.18 does on a `.ts` file (R15, D8).
- The same block, exit code and empty stderr come out when a substituted `node` exits 0 with empty output (R15).
- With the real `node`, a group whose types the branch does not match gives that block (R14).
- With the real `node` and a `.claude/viber.yml` holding no `branching:` group, and with no `.claude/viber.yml` at all, the block is the same (R14).
Verify: node --test tests/scripts/pr-facts.test.ts => every test passes, among them the ones on a missing node, a failing node part, an empty output, no match and a missing group

### T7 - Name the optional issue in the argv line of branch.sh
Delivers: The header of `branch.sh` shows the optional issue between the type and the text, as `branch.ts` and the skill pass it.
Covers: R17, D10
Files: viber/skills/branch/scripts/branch.sh
Blocked-by: none
TDD: none (no-runtime)
Tests: none
Seam: none
Model: haiku
DoD:
- The `Contract` argv comment line in the header of `viber/skills/branch/scripts/branch.sh` reads as R17 says, and no other line of the file differs.
Verify: grep -n -i -A 3 "contract" viber/skills/branch/scripts/branch.sh => the argv line names the optional issue (`#N` or an issue link) between the type and the text
