# Test run rules in one shared reference file

Status: accepted (2026-11-30)

Four agents in the three build flows run test or build commands: the final tester, the task reviewer, the task coder and the simple coder. The rules for such a run (a foreground call, the full log with the command's own exit code, waiting for a command moved to the background, what counts as an unread run) are kept in one reference file, `test-run.md`, in the plugin's references directory. Each agent reads it through the `refs:` line of its brief, so every script that writes one of those briefs, `direct.sh start` included, now passes that line. The user chose this against the recommended option and gave no reason.

Rejected: the same text copied into each of the four agent files, kept in step by a `change together` line - this was the recommended option, and it needs no `refs:` line in any brief.

Consequences: an agent only follows the rules if its brief carries `refs:` and it reads the file, so a new agent that runs tests needs both a `refs:` line from its script and a pointer to the reference; going back to copied text means editing all four agents and the briefs of three flows.

Addendum (2026-12-10): the per-task reviewer now checks UI only and runs no test or build command, so three agents follow the shared reference: the final tester, the task coder and the simple coder.
