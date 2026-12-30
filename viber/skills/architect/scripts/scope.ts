/*
 * scope.ts - reads the history for a review of the architecture. The entry
 * holds no logic: lib/scope-run.ts does all of it, and the callers run it
 * through the wrapper scope.sh.
 *
 * Contract:
 *   argv   : start "<out dir>" ["<path>"]
 *              <out dir> the directory files.txt is written to, created when
 *              absent, absolute or relative to the repository root (without
 *              git to the cwd); <path> a file or a directory the review is
 *              limited to, absolute or relative to the cwd, an empty one read
 *              as none.
 *            commits "<file>"...
 *              the files of one candidate, repo-relative as in files.txt
 *              or absolute; a directory stands for every file below it.
 *   cwd    : any directory inside the host project, a repository or not.
 *   env    : none; the stamp is the local time of the process.
 *   writes : <out dir>/files.txt, only with HISTORY=yes.
 *   stdout : of start, STOP=no-path alone when <path> does not exist, else
 *              HISTORY=yes | no - no without git, outside a repository, with
 *                fewer than 20 commits on HEAD in the whole repository, with a
 *                <path> outside it, or when git cannot read the history.
 *              STAMP=<yyyyMMddHHmmss>
 *              SCOPE=<path> - only with a <path>: relative to the repository
 *                root (without git to the cwd), `.` for that directory itself,
 *                absolute when outside it.
 *              FILES=<out dir>/files.txt - only with HISTORY=yes: one
 *                `<commits> <repo-relative path>` line per existing file at or
 *                below <path> changed in the last 6 months, most commits
 *                first, equal counts by path; empty when there is none.
 *            of commits, COMMITS=<n>: the distinct commits of the last 6
 *              months touching any of the files.
 *            A merge commit counts for the 20, and touches no file.
 *   stderr : one `error: scope.sh: ...` line when the exit is not 0.
 *   exit   : 0, also with STOP= and HISTORY=no; 1 when files.txt cannot be
 *            written or `commits` cannot read the history; 2 on bad usage.
 */

import { systemClock } from "../../handoff/scripts/lib/adapters/clock.ts";
import { nodeFs } from "./lib/adapters/fs.ts";
import { gitCommand } from "./lib/adapters/git.ts";
import { runScope } from "./lib/scope-run.ts";

const result = runScope(process.argv.slice(2), process.cwd(), { fs: nodeFs, git: gitCommand, clock: systemClock });
process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
process.exitCode = result.exit;
