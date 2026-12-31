# Check hook, session record

## Check hook

- It runs at the end, not per `Edit`: mid-change or in TDD's red phase a file breaks checks for a moment.
- It holds once: a coder that cannot satisfy a check would never end its build.
- It holds only for more violations than the file held at HEAD: the instruction offers no way out for an old one.
- Coders edit mostly through Bash, which the record misses, so a file's owner is also read from the plan and the return. Rejected: `tool_response.bashEditDiff` (mixes in changes of concurrent commands, may be missing, its docs forbid it for a policy), a git snapshot around each command (does not tell which coder), a worktree per coder (ignored files missing there, each task needs a merge).

## Session record

- `write-record.sh` stays synchronous: with `async: true` a commit may read the record before the last write lands.
- Per-`agent_id` records are kept only with the checks runner installed: elsewhere `.temp/` may not be ignored. An agent a coder starts has its own record, so the coder's misses its files.
- The manifest's `<session-id>` is a time stamp, not `${CLAUDE_SESSION_ID}`.
- Telling a coder that another changed its file: rejected `SendMessage` (a coder must know the others and remember to write) and a watch in each coder (a running one makes its return `INTERIM`).
