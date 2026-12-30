---
name: verification
description: Installs the nightly GitHub Actions job that runs the verification tests of build.verification in .claude/viber.yml. User-only.
allowed-tools: Read, Edit(./.temp/viber/verification/**), Bash(${CLAUDE_SKILL_DIR}/scripts/verification.sh:*)
user-invocable: true
disable-model-invocation: true
model: sonnet
effort: medium
---

# verification

```!
"${CLAUDE_SKILL_DIR}/scripts/verification.sh"
```

The lines above are trusted: never open `.claude/viber.yml` or run git yourself.

- `ERROR=` -> show the line and stop.
- `STOP=no-kinds` -> say that nothing is installed: `build.verification` of `.claude/viber.yml` lists none of `property`, `fuzz`, `contract`, `smoke`, `e2e`, each a `- <kind>` line under the key. Stop.
- `STOP=no-github` -> say in one sentence that nothing is installed, the remote not being on GitHub. Stop.

Write no file but the draft, and that one through `Edit`: the script writes the rest. Never touch `.claude/verification/defs/` or another workflow.

## Ask

Ask in one prose message, then end the turn:

- the runs a day, 1 or more, and the hour of each, 0-23
- the time zone, an IANA name: default `ZONE=`
- the branch to verify: default `BRANCH=`, none on `unknown`

## Draft

`<hour>` once per run:

```
"${CLAUDE_SKILL_DIR}/scripts/verification.sh" draft "<zone>" "<branch>" <hour> <hour>
```

- `STATUS=invalid-...` -> ask for that value again.
- `DRAFT=<path>` -> the workflow to complete.

Read every file of `WORKFLOWS=`, and with `WORKFLOW=present` also `.github/workflows/viber-verification.yml`: take its preparation over where the other workflows still agree with it. From them and the project instructions, `Edit` the draft:

- `runs-on:` -> the runner label of the host's test job.
- `# {{PREPARE}}` -> the steps the host's tests need before they run (toolchains, dependency install, services), or no line. A Node setup among them only for 22.18 or newer: the runner needs it.
- `smoke` or `e2e` in `KINDS=` -> `env:` entries of the last step: the address of the deployed environment and what its tests log in with, each one line `<name the tests read>: ${{ vars.<NAME> }}` or `: ${{ secrets.<NAME> }}`; the runner masks in its issue what such a line sets from a secret.

Keep every other line as written: the install refuses a draft that lost one. Ask in prose for each secret or variable name no file gives: never invent one.

Show the draft whole, as it stands in the file, and ask whether to install it; with `RUNNER=differs` ask too whether to replace `.claude/verification/run.test.mts`, which differs from the plugin's. On a change the user asks for: edit, show and ask again.

## Install

Only once the user accepted that draft, with ` runner` appended for a runner to replace:

```
"${CLAUDE_SKILL_DIR}/scripts/verification.sh" install
```

- `STATUS=invalid-draft` -> put the line it names back, then show and ask again.
- `STATUS=no-draft` -> back to Draft.
- Any other line -> report it as printed.

End on the paths of the `created` and `replaced` lines, left uncommitted, and on one sentence: the schedule starts once the workflow file is on the default branch.
