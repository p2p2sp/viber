# viber plugin

- `claude --plugin-dir ./viber`: a session on the working copy.
- Tests pin the scripts only: no test fails when an agent, a skill or a header drifts from them, bar a copy of the integration gate's lists (`prompts.test.ts`). Read before changing:
  - `CLAUDE.planner.md`: intent file, phases, code map, plan.
  - `CLAUDE.build.md`: Full flow, tests, reviews.
  - `CLAUDE.checks.md`: checks, check-writer.
  - `CLAUDE.simple.md`: Simple and Direct flows.
  - `CLAUDE.memory.md`: memory, `references/claude-md-*.md`.
  - `CLAUDE.hooks.md`: check hook, session record.
  - `CLAUDE.hosts.md`: host repositories, setup, guardrails, verification.

## Prompts

- What a script can decide never stands in a prompt, nor that a script decides it: the script hands the agent the instruction that holds.
- Prompts travel by path: the skill copies a dispatch word for word, so text in the body is paid twice.
- A script never runs a command an agent hands it (a test wrapper, a verification `run`): it would pass the user's `deny` rules by.
- A skill never reads its sub-agents' files. Exception, `simple-planner` on `VERDICT: FAIL`: that flow has no writer agent, and in plan mode only the session can edit the plan and knows what the conversation settled.
- No user decides during a build: an implementor skill never asks, a coder settles what is open and records it, a run that cannot go on is interrupted and left open, for the user to resume or abandon.
- A new agent names `autoCompactWindow`: 500000 for a coder or `full-plan-reviewer`, 400000 for any other and for `skills/extension/templates/agent.md`.
- An agent of long work keeps its state in files, written when made, and says what it reads again after a summary.
- A new prompt that reads code to plan or audit it says a file under a git-ignored directory is no part of it.
- Skill descriptions and `hooks/content/manifest.md` load into every session: keep them minimal.

## Scripts

- Bash targets 3.2.
- A skill runs a script only as one literal line matching its `allowed-tools` prefix: a new, renamed or newly called script needs that frontmatter line.
- Branching rules are data in `.claude/viber.yml`, never a rule file: a script reads no prose.
- The number in a branch name counts as an issue only when that issue is open: `feature/404-page` is no issue 404.
