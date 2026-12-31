# viber/skills

- A build attributes changes per file, never per line. Rejected: `FILES:` and the plan with no record (a forgotten file leaves an incomplete commit), a git worktree per build (changes how the user works).
- `viber:commit` cannot carry a path holding a blank, a comma or an apostrophe: `listable` (`simple-commit.ts`) and step 8 of `branch/references/before-build.md` both leave it out, change them together.
- The branch is asked for at the confirmation, not at the build start: the plan would rest on older code than the fetched base, and implementors ask nothing. Uncommitted changes are committed after the branch exists: a commit on the base would stay there.
- The `branching:` group lives in users' repositories: renaming a key means migrating each by hand.
- `memory` sends one editor per target, which places the nodes itself. Rejected: one agent per node, it needs writer waves and a reconcile pass.
