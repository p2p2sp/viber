# Outcome: 2026-12-04-16-13-40_simple-script-read-the

## Summary

Delivered: the Simple and Direct flows now carry a UI mockup as the Spec flow does. In the Simple flow, `simple-plan` writes the `Mockup: <path>` line. `simple.sh start` copies the file to `prototype.html`, or fails with `cannot read the mockup: <path>`. The stage and fix coders get a `mockup:` line, the `code-review` instruction checks the diff against the mockup, and the copy is archived as `prototype.html` beside `outcome.md`. `simple-coder` has the mockup binding rule, and `simple-reviewer` accepts the one `Mockup:` path under a git-ignored directory. In the Direct flow, `implementor` adds `mockup:` to every stage prompt. The root `CLAUDE.md` names the new line, label, error and file. Plans without a mockup behave as before.
Not delivered: none
Spec drift: none. One choice the plan left open was settled by the build: `simple-reviewer` checks with Glob that the `Mockup:` path exists, and `simple.sh start` reads a Git Bash drive path `/x/...` as `X:/...` when the path does not read as written. `start` still refuses an unreadable mockup.
Next: nothing

## Stages

- T1 - Simple script: read the Mockup line at start, copy it, hand mockup: to the stage and fix coders, extend the code-review line, copy prototype.html beside outcome.md and name it in the final commit, with tests and simple.ts's header: done
- T2 - Agents and plan skill: the mockup rule in simple-coder, the Mockup line in simple-plan and its exception in simple-reviewer, any mockup mention the simple-implementor skill needs: done
- T3 - Direct flow: the implementor skill adds mockup: to every stage prompt from the last Mockup line of the conversation: done
- T4 - Root CLAUDE.md: the Simple and Direct flow entries and the mockup rule name the new line, label, error and file: done
