/*
 * check-gate.ts - viber / SubagentStop hook: a coder of a build that ends
 * with DONE while a file it wrote violates a check of the host project
 * (.claude/checks/) is held once and told what to fix. The entry holds no
 * logic: lib/check-gate.ts decides, scripts/lib/checks.ts loads and runs the
 * checks.
 *
 * Contract:
 *   stdin  : the SubagentStop payload: "session_id", "cwd", "agent_id",
 *            "agent_type", "agent_transcript_path", "stop_hook_active",
 *            "last_assistant_message".
 *   env    : CLAUDE_PROJECT_DIR, used when the payload has no "cwd".
 *   reads  : the record of the files that agent wrote
 *            (scripts/lib/session-record.ts), the checks of the repository
 *            above "cwd" and, of the recorded files, those a check matches;
 *            the agent's prompt (the first user message of its transcript)
 *            and the files that prompt leads to, see `reported` below.
 *   stdout : nothing when the agent may finish. To hold it:
 *            {"decision":"block","reason":"..."}, the reason being the one
 *            instruction and, per check, its id, its `why` and each file with
 *            the lines and messages of its violations.
 *   exit   : 0, always. Unreadable input or any failure lets the agent
 *            finish: the final test run runs every check again.
 *
 * The agent is held only when all of these are true:
 *   1. it is `task-coder` or `simple-coder`, with or without `viber:`;
 *   2. "stop_hook_active" is not true: it was not held at this ending yet;
 *   3. the last `STATUS:` line of its return says DONE;
 *   4. the runner .claude/checks/run.test.mts is installed;
 *   5. a file of its own record, which git does not ignore and which is a
 *      regular file, holds more violations of a matching check than the
 *      check's `known` counts for it, and this build has no report of that
 *      check as outdated.
 *
 * reported : a check this build already reported as outdated is skipped. The
 *            prompt of the ending coder tells the build, so a report of
 *            another build counts for nothing:
 *              Full   : `task-coder`. The `outdated` of <work>/state.json and
 *                       the `OUTDATED | <check id> | <reason>` lines of the
 *                       `notes:` file, <work>/notes/<name>.md.
 *              Simple : `simple-coder` with a `report:` line. The `outdated`
 *                       of <dir>/state.json and the same lines of the
 *                       `report:` file, <dir>/report/<id>.md.
 *              Direct : `simple-coder` without one. The ids of the prompt's
 *                       `outdated:` line and the same lines of its return.
 *            An `OUTDATED` line in the return of a Full or Simple coder is no
 *            report: the build reads its file alone.
 */

import fs from "node:fs";
import { checkedFiles, hasRunner, loadChecks, regularText } from "../../scripts/lib/checks.ts";
import { gateAnswer } from "./lib/check-gate.ts";

let raw = "";
try {
  raw = fs.readFileSync(0, "utf-8");
} catch {
  // Unreadable input: the gate gives no answer to an empty payload.
}
const answer = await gateAnswer(raw, process.env.CLAUDE_PROJECT_DIR ?? "", {
  exists: (path) => fs.existsSync(path),
  real: (path) => {
    try {
      return fs.realpathSync.native(path);
    } catch {
      return null;
    }
  },
  text: regularText,
  hasRunner,
  checkedFiles,
  loadChecks,
});
if (answer !== null) process.stdout.write(`${answer}\n`);
