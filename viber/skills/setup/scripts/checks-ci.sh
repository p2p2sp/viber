#!/usr/bin/env bash
#
# checks-ci.sh - a sourced library: checks_ci prints what the user still has to
# do in their CI for the installed action of the checks to run. Setup never
# edits a workflow, and the action alone runs nothing. bootstrap.sh prints it
# for an action installed before this run, reset-file.sh for one it creates.
#
# Contract:
#   usage  : `. "$here/checks-ci.sh"`, then `checks_ci <root>`, the repository
#            root, with the action installed.
#   reads  : the *.yml and *.yaml of <root>/.github/workflows/. A workflow is
#            connected when a line of it names, outside a comment,
#            .github/actions/viber-checks or .claude/checks/run.test.mts.
#            viber-checks.yml, the workflow an earlier setup installed, counts
#            for nothing: it is to be deleted.
#   stdout : nothing when a workflow is connected and viber-checks.yml is gone;
#            otherwise a block opened by a `CI:` line: the job to add, as fenced
#            YAML, when no workflow is connected, and the deletion of
#            viber-checks.yml while it exists.
#   exit   : 0.

checks_ci() {
  local old=.github/workflows/viber-checks.yml connected=0 file
  for file in "$1"/.github/workflows/*.yml "$1"/.github/workflows/*.yaml; do
    if [ ! -f "$file" ] || [ "$file" = "$1/$old" ]; then continue; fi
    if grep -qE '^[^#]*(\.github/actions/viber-checks|\.claude/checks/run\.test\.mts)' "$file"; then
      connected=1
    fi
  done
  if [ "$connected" = 1 ]; then
    if [ -f "$1/$old" ]; then
      echo "CI: delete $old, another workflow already runs the checks"
    fi
    return 0
  fi
  cat <<'EOF_JOB'
CI: add this job to a CI workflow that runs on `pull_request` and has no `paths:` filter:
```yaml
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: ./.github/actions/viber-checks
```
EOF_JOB
  if [ -f "$1/$old" ]; then
    echo "Then delete $old, which the job replaces."
  fi
  return 0
}
