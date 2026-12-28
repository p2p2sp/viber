# viber/skills

- A build attributes changes per file, never per line. Rejected: `FILES:` and the plan with no record (a forgotten file leaves an incomplete commit), a git worktree per build (changes how the user works).
- `simple-plan` reads the report of `viber/agents/simple-reviewer.md`: its format is a contract, change both together.
- `viber:commit` cannot carry a path holding a blank, a comma or an apostrophe: `listable` (`simple-commit.ts`) and step 8 of `branch/references/before-build.md` both leave it out, change them together.
- `branch/references/before-build.md` reads the output lines of `branch.ts` and is followed by `intent` and `fixer`: change them together, no test reads it or those two skills.
- The branch is asked for at the confirmation, not at the build start: the plan would rest on older code than the fetched base, and implementors ask nothing. Uncommitted changes are committed after the branch exists: a commit on the base would stay there.
- The `branching:` group lives in users' repositories: renaming a key means migrating each by hand.
- `extension/templates/agent.md` names the brief labels and `VERDICT:` words of `build-close.ts` and `simple-run.ts`: change the three together, no test reads the template.
- `SECTIONS` and `MANDATORY` of `spec/scripts/spec-check.sh` must match `spec/references/spec-template.md`: no test compares them.
- Renaming a file of `ui-designer/references/`: tests compare only `UI_REFS` and `index.md`; also change `plan-template.md`, the header of `plan.ts`, the names in `ui-designer/SKILL.md` and its `anti-slop.md` and `index.md` preloads.
- `memory` sends one editor per target, which places the nodes itself. Rejected: one agent per node, it needs writer waves and a reconcile pass.
