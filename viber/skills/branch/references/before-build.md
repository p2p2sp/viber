# Before the picked path

Read by `intent` after a path other than Prototype is picked, and by `fixer` once its test proves the bug, with the path of its failing test handed over. Every question goes through `AskUserQuestion`, every field in the conversation's language, except the proposed description, which is English.

## 1. Facts

Run `"<branch.sh>" state` as one Bash line (`<branch.sh>` is the script path the reading skill gives). When the interview started from an `outcome.md` (it was invoked with its path), run `"<branch.sh>" state "<path of that outcome.md>"` instead.

- No `type:` line in its output (detached HEAD, no `branching:` group, no complete type based on the current branch): ask nothing; the picked path starts on the current branch.
- Otherwise `branch:` is the current branch and each `type:` line is a type based on it, in file order.
- With a failing test handed over by `fixer`, its path is no uncommitted change: the `changed:` lines are read without it, in steps 5 and 8.

## 2. Branch question

One call, header `Branch`:

- `New branch`: description is the proposed description, 2-5 English words naming what the change is for.
- `Stay on the current branch`: description `Stay on <branch>`. The picked path starts on the current branch.

The user may type a description of their own instead of choosing `New branch`; that text replaces the proposed one.

## 3. Type step

Order the `type:` lines: the type the change fits first, the others after it in file order.

- One type in all: no type step; that type is taken.
- Up to 4 types: one call, one option per type.
- More than 4: a call holds the next 3 types and an option `More`, which opens the next call. The last call holds what is left, at most 4, with no `More`.

## 4. Unpushed commits

Only when `state` printed `unpushed: <n>` with `n` above 0. One call, header `Unpushed`, saying that the base `<branch>` holds `<n>` commits that are not on the remote and that the new branch is cut from the remote base:

- `Push the base`: description `Push <branch>, then create the branch with the commits`.
- `Create without them`: description `Create the branch from the remote base, the commits stay out of it`. Left out when `state` printed `outcome: not on remote base`: the file would vanish from the tree and the next phase would have nothing to start from; the call then holds the other two options.
- `Stay on the current branch`: description `Stay on <branch>`. Nothing is created; the picked path starts on the current branch.

On `Push the base`, run `"<branch.sh>" push-base` as one Bash line before the create. A `pushed:` line: go on to the create. A `STOP:` line: step 7. Never push in any other case.

## 5. Uncommitted changes

Only when a branch is to be created (not on `Stay on the current branch`) and `state` printed `changed:` lines other than the failing test handed over by `fixer`: alone, that test raises no question. One call, header `Uncommitted`, saying that the uncommitted changes go along to the new branch:

- `Commit them`: description `Commit the changes on the new branch, once it is created`.
- `Leave them uncommitted`: description `They go along to the new branch uncommitted`.

## 6. Create the branch

Run one Bash line: `"<branch.sh>" "<type>" ["#<issue>"] "<description>"`. The issue only when the conversation names one, as `#N` or an issue link; the description last.

Tell the user, in the conversation's language, what the create printed:

- `branch:`, `base:`, `start:`: the new branch name, the remote branch it was cut from, and the commit it starts at.
- `note:`: the base was not refreshed and the remote was not checked for the name.
- `issue:`: the type has no `{issue}`, so the issue number is not in the branch name.

A `STOP:` goes to step 7.

When the create printed `branch:`, run `"<branch.sh>" base-ahead "<base>"` as one Bash line, `<base>` being the `branch:` of step 1. A number above 0: say in one line, in the conversation's language, that the remote base was ahead of the code read in the interview by that many commits, and go on with no question. 0 or no line: say nothing.

## 7. Refused: `STOP:` of the create or of `push-base`

Show the script's `STOP:` line as printed (git's reason included), then one call, header `Refused`:

- `Another description`: ask for the description in prose, then step 4 again (it asks only while the base has unpushed commits), then step 6 again. The type, the issue and the answer of step 5 stand.
- `Go on on the current branch`: nothing is created; the picked path starts on the current branch.
- `End`: the path does not start.

## 8. Then

On `Commit them`, and only when the create printed `branch:`, invoke `viber:commit` once, on the new branch: with no argument when no failing test was handed over; otherwise with the list of the other `changed:` paths, space-separated, never with no argument. A path holding a blank, a comma or an apostrophe is left out of that list and named in one line, uncommitted; when no path is left, `viber:commit` is not invoked. On `Leave them uncommitted`, or when no branch was created, nothing is committed.

The path picked before step 1 starts, on the new branch or on the current one, without asking for it again. No path starts on the base unless the user chose `Stay on the current branch` or `Go on on the current branch`, or step 1 finds no type. `End` starts no path.
