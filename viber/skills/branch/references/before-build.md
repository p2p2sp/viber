# Before the picked path

Read by `intent` after a path other than Prototype is picked. Every question goes through `AskUserQuestion`, every field in the conversation's language, except the proposed description, which is English.

## 1. Facts

Run `"<branch.sh>" state` as one Bash line (`<branch.sh>` is the script path the reading skill gives).

- No `type:` line in its output (detached HEAD, no `branching:` group, no complete type based on the current branch): ask nothing; the picked path starts as today.
- Otherwise `branch:` is the current branch and each `type:` line is a type based on it, in file order.

## 2. Branch question

One call, header `Branch`:

- `New branch`: description is the proposed description, 2-5 English words naming what the change is for.
- `Stay on the current branch`: description `Stay on <branch>`. The picked path starts as today.

The user may type a description of their own instead of choosing `New branch`; that text replaces the proposed one.

## 3. Type step

Order the `type:` lines: the type the change fits first, the others after it in file order.

- One type in all: no type step; that type is taken.
- Up to 4 types: one call, one option per type.
- More than 4: a call holds the next 3 types and an option `More`, which opens the next call. The last call holds what is left, at most 4, with no `More`.

## 4. Create the branch

Run one Bash line: `"<branch.sh>" "<type>" ["#<issue>"] "<description>"`. The issue only when the conversation names one, as `#N` or an issue link; the description last.

Relay the output as the `branch` skill says. A `STOP:` follows that skill's rules too.

## 5. Then

The picked path starts as today, on the new branch.
