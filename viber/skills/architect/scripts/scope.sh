#!/usr/bin/env bash
#
# scope.sh - reads the history for a review of the architecture: the wrapper
# that runs scope.ts beside it.
#
# Every rule and every stdout line live in scope.ts and lib/, never here, so
# the architect skill and agent keep this call line.
#
# Contract:
#   argv   : handed to scope.ts as given; its header defines the call forms.
#   cwd    : any directory inside the host project.
#   env    : PATH must resolve `node` (22.18 or newer, which runs a .ts file).
#   file   : scope.ts beside it and lib/ beside it.
#   writes : what scope.ts writes: files.txt in the directory given to `start`.
#   stdout : what scope.ts prints.
#   stderr : what scope.ts prints when the exit is not 0.
#   exit   : that of scope.ts: 0, 1 or 2. 127 with no `node` on PATH.
#
set -u

exec node "${0%[/\\]*}/scope.ts" "$@"
