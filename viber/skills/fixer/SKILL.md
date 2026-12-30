---
name: fixer
description: Proves a bug's root cause with a failing test, applies no fix. Handle a reported bug yourself first; suggest this in one line only when a proven root cause would help, and invoke it only after the user agrees or names it.
allowed-tools: Read, Grep, Glob, Bash, Write, Edit, Skill, AskUserQuestion, Bash(${CLAUDE_PLUGIN_ROOT}/skills/branch/scripts/branch.sh:*)
---

# Fixer

Run `ExitPlanMode` first, if plan mode is active.

Prove the reported bug with one failing test. Running this skill approves writing that test: edit no other file.

1. Find the root cause in the code. Ask the user only what the code cannot show. A file under a git-ignored directory (`.temp/`, build output) is no part of the code.
2. Write one test in the project's test suite, at the lowest layer that shows the bug, asserting the expected behaviour. Never as a new row of a parameterised integration test: where only a real dependency shows the bug, write a new test of that path or add the assertion to its existing one.
3. Run it. Red is a failure on that assertion: fix a typo, import or harness failure and rerun.

## Not red

Delete the test, tell the user what you checked and why the bug is unproven, stop.

## Red

Tell the user in one sentence the bug, its root cause and the test's path, and that a short plan to approve comes next. Ask no question about the path: the fix always goes through `viber:simple-planner`.

1. Read `${CLAUDE_PLUGIN_ROOT}/skills/branch/references/before-build.md` whole and follow it, the test's path being the failing test handed over. Its `<branch.sh>` is `"${CLAUDE_PLUGIN_ROOT}/skills/branch/scripts/branch.sh"`, run as one literal Bash line.
2. Unless it ended on `End`, invoke the `viber:simple-planner` skill, handing it as settled: the root cause, the test's path, the fix turns that test green without editing it.

Never invoke `viber:direct-implementor` and never fix the bug yourself, not even when the user asks for it in an answer.
