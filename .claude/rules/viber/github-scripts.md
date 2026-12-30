---
paths:
  - "viber/scripts/pr-*.{sh,ts}"
  - "viber/skills/issue-create/scripts/issue-create.sh"
  - "viber/skills/issue-read/scripts/issue-read.ts"
---

- Print a success line only after `gh` exited 0 and returned a well-formed URL; else one `ERROR <script>: ...` line on stderr and an empty stdout: the skill trusts the block and never re-checks.
- Once the issue or pull request exists, report a failed extra (type, parent, assignee) as a field with exit 0: an error makes the caller create it twice.
- Delete the body file only after the create succeeded: a failed run is retried from it.
- Pass the host of a URL argument to every `gh api` call as `--hostname`: without it GitHub Enterprise links reach github.com.
- Make the `--jq` filter of a `--paginate` call emit one line per record: the pages joined are no valid JSON.
