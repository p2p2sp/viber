---
name: fixer
description: Traces a reported bug to its root cause and proves it with a failing test, then asks whether to plan the fix through a short plan or a spec - it applies no fix itself. When the user reports a bug or asks for a fix, handle it yourself first; suggest this skill in one line only when a proven root cause would help, and invoke it only after the user agrees or names it.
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

Tell the user in one sentence the bug, its root cause and the test's path, then ask one `AskUserQuestion`, every field in the conversation's language:

- "Short plan -> Build" (Recommended): "Skip the spec: approve a short plan, build in a fresh context". Invoke the `viber:simple-plan` skill after the steps below.
- "Spec -> Plan -> Build": "Full path: spec, task plan, build by agents". Invoke the `viber:spec` skill after the steps below.

Either carries as settled: the root cause, the test's path, the fix turns that test green without editing it.

Steps after the answer: read `${CLAUDE_PLUGIN_ROOT}/skills/branch/references/before-build.md` whole and follow it, the test's path being the failing test handed over. Its `<branch.sh>` is `"${CLAUDE_PLUGIN_ROOT}/skills/branch/scripts/branch.sh"`, run as one literal Bash line. Then invoke the skill of the answer, handing it the test's path.

Never invoke `viber:implementor` and never fix the bug yourself, not even when the user types an answer of their own.
