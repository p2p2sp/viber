#!/bin/sh
#
# issue-read.sh - prints a GitHub issue with its comments and saves the images
# embedded in them: the wrapper that runs issue-read.ts beside it.
#
# It exists so the skill keeps one call line, pre-approved once, while the
# steps live in issue-read.ts and lib/issue-images.ts.
#
# Contract:
#   argv   : handed to issue-read.ts as given; its header defines them.
#   cwd    : any directory; a bare issue number needs one inside its repository.
#   env    : PATH must resolve `node` (22.18 or newer, which runs a .ts file),
#            `gh`, `git` and `curl`.
#   file   : issue-read.ts and lib/ beside it.
#   stdout : what issue-read.ts prints.
#   exit   : that of issue-read.ts. 127 with no `node` on PATH.
#
set -u

exec node "${0%[/\\]*}/issue-read.ts" "$@"
