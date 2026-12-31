# viber plugin

- `claude --plugin-dir ./viber`: a session on the working copy.
- Tests pin the scripts only: no test fails when an agent, a skill or a header drifts from them. Before changing a label, a line format, a file name or a rule text, read the section of its flow and change every place it lists:
  - `CLAUDE.planner.md`: intent file, phases, code map, plan, ADR records.
  - `CLAUDE.build.md`: Full flow, tests, reviews, QA, mockup.
  - `CLAUDE.simple.md`: Simple and Direct flows.
  - `CLAUDE.memory.md`: memory, rules, `references/claude-md-*.md`.

## Prompts

- What a script can decide never stands in a prompt, nor that a script decides it: the script hands the agent the instruction that holds. An agent's rules that hold in one mode only are parts in `prompts/<agent>/`, chosen by `scripts/lib/prompts.ts` from the labels of the dispatch; its own prompt keeps what always holds.
- Prompts travel by path: the skill copies a dispatch word for word, so text in the body is paid twice.
- A script never runs a command an agent hands it (a test wrapper): it would pass the user's `deny` rules by.
- A dispatch label or a return line changes in the agent and its skill together.
- A skill never reads its sub-agents' output: files travel by path, agents return fixed lines (`STATUS:`, `VERDICT:`). One exception, `simple-planner` on `VERDICT: FAIL`: that flow has no writer agent, and in plan mode only the session can edit the plan and knows what the conversation settled.
- No user decides during a build: an implementor skill never asks, a coder settles what is open and records it, a step that cannot finish is closed by the script.
- A new agent names `autoCompactWindow`: 500000 for a coder or `full-plan-reviewer`, 400000 for any other and for `skills/extension/templates/agent.md`.
- An agent of long work keeps its state in files, written when made, and says what it reads again after a summary.
- A new prompt that reads code to plan or audit it says a file under a git-ignored directory is no part of it.
- Skill descriptions and `hooks/content/manifest.md` load into every session: keep them minimal.

## Scripts

- Bash targets 3.2.
- A skill runs a script only as one literal line matching its `allowed-tools` prefix: a new, renamed or newly called script needs that frontmatter line.
- Branching rules are data in `.claude/viber.yml`, never a rule file: a script reads no prose.
- The number in a branch name counts as an issue only when that issue is open: `feature/404-page` is no issue 404.

## Host checks

- The runner and checks import no plugin file: a host's CI has no plugin.
- Setup never edits a host's workflow: it installs the action `viber-checks` and prints the job to add (`checks-ci.sh`). That advice asks for a workflow with no path filter: on a required status it can block a pull request for good.

## Guardrails

- `guardrails` is an agent, not a part of the setup skill: setup runs on haiku and carries script lines, the audit judges. It returns its `GAP:` lines, so setup reads no report.
- It installs nothing and counts no errors: turning a guard on in old code is a change of its own, planned by `intent`.
- Change together: the return lines and the `report:` label (`agents/guardrails.md`, `setup/SKILL.md`), the guard names (both, README).

## Host verification

- The runner (`skills/verification/templates/run.test.mts`) imports no plugin file: a host's CI has no plugin.
- It runs only in GitHub Actions and no build or script runs a verification test: a definition's `run` is a command an agent wrote, which in a session would pass the user's `deny` rules by.
- Nothing reads the nightly result back: the runner opens the issue.
- The runner takes only an issue the job opened (`creator=github-actions[bot]`) and trusts a marker in a comment only of the job or of a writer of the repository: anyone may open an issue or comment. It masks in the issue the token and the variables the workflow file sets from `secrets.`: the log is masked by Actions, an issue is not.
- Change together:
  - What the runner needs of its job (the path and command, `GITHUB_TOKEN`, `permissions`, the `concurrency` group, a secret as `<NAME>: ${{ secrets.<NAME> }}` on one line): `templates/viber-verification.yml`, `verification/SKILL.md`.
  - That template: every line of it, comments aside, is one `verification.ts` demands of a draft (`lacking`, `FILLED` for a `{{NAME}}`); the lines the skill may change are named in `verification/SKILL.md`.
  - Output lines of `verification.ts`: its header, `verification/SKILL.md`.
  - The kinds: `KINDS` of the runner, `VERIFICATION_KINDS` (`build-config.ts`), the comment in `setup/templates/viber.yml`, `STOP=no-kinds` in `verification/SKILL.md`.
  - The runner's path: `VERIFICATION_RUNNER` (`build-config.ts`), the workflow template, `verification/SKILL.md`.
  - A definition (`.claude/verification/defs/<kind>-<slug>.mts`, its fields, `VIBER_VERIFICATION` and its values): the runner, `definitionKinds` (`plan-order.ts`), `plan-check.ts`, `prompts/shared/verification-test*.md`, `prompts/plan-writer/verification.md`, `prompts/full-plan-reviewer/verification.md`.
  - The tasks that write the tests: `CLAUDE.planner.md`.
  - README section `Nightly verification`: the kinds and their conditions (`prompts/shared/verification-task-*.md`), the questions of the skill, the runner's 30 minutes, 5 hours, 20 lines, masking and issue title.
  - `on_github` of `setup/scripts/bootstrap.sh`: `onGithub` of `verification.ts`.

## Check hook

- `check-gate.sh` repeats rules of the runner (globs, skipped files, `known`), because importing the runner runs it: change `scripts/lib/checks.ts` and `skills/setup/templates/run.test.mts` together.
- It runs at the end, not per `Edit`: mid-change or in TDD's red phase a file breaks checks for a moment.
- It must fail open and hold once (`stop_hook_active`): a coder that cannot satisfy a check would never end its build. The final test run still runs every check.
- It holds only for more violations than the file held at HEAD: the instruction offers no way out for an old one.
- Whose a file is, `ownFiles` reads from the plan and the return (`Files` of the `task:` file, `FILES:`, bar `shared:`) beside the record: coders edit mostly through Bash, which the record misses. A file none of them names holds nobody. Rejected: `tool_response.bashEditDiff` (it mixes in the changes of commands running at the same time, may be missing, and its docs forbid it for a policy), a snapshot of git around each command (it does not tell which coder), a worktree per coder (ignored files are missing there, and each task needs a merge).
- Its `matcher` in `hooks.json`, that of `SubagentStart` and `CODER` in `hooks/scripts/lib/write-record.ts` all name the coders: rename in all.

## Session record

- `write-record.sh` starts node only for a payload that names a coder, for an open record and for a payload it cannot read with certainty: most writes of a session are recorded nowhere.
- `write-record.sh` stays synchronous: with `async: true` a commit may read the record before the last write lands.
- It keeps the session's record, only while a build holds it open, and beside it one per `agent_id` of a coder, build or not, only with the runner of the checks installed: elsewhere `.temp/` may not be ignored. Commits read the session's: an agent a coder starts has its own record, so the coder's misses its files.
- Its id is `${CLAUDE_SESSION_ID}`: the hook payload carries the same one. The manifest's `<session-id>` is a time stamp of `session-start.sh`, not the session's id. That script finds it again in the transcript by the text ``<session-id>`: `<17 digits>``: change `manifest.md` and `session-start.sh` together.
- Its `#` lines are no entries. They tell which coder wrote an entry, when it started and what it was told: from them the hook notes to a coder, beside its own write, that another changed a file of its (`noteFor`: its text alone says what to do, no prompt holds a rule on it). Rejected: `SendMessage` (a coder must know the others and remember to write), a watch in each coder (a running one makes its return `INTERIM`).
- It sees no change made through Bash: `task-coder` and `simple-coder` name those in `FILES:`.

## Change together

- `LANDED:` line of `plan.sh`: `hooks/scripts/lib/plan-gate.ts`, `plan-run.ts`, `plan-drive.ts`.
- Labels of a dispatch that choose its prompts: `scripts/lib/prompts.ts`, the script that sends it.
- Findings keys `file`, `line`, `severity`, `summary`, `failure_scenario`: `pr-review` skill, `scripts/lib/pr-review.ts`.
- Marker `<!-- viber:pr-feedback <key> -->`: `pr-reply.sh`, `pr-threads.sh`.
- Shape of `pr-feedback/<N>/review.md`: `pr-feedback` skill, `pr-reply.sh`.
